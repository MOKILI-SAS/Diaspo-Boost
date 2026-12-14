import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PrismaClient } from '@prisma/client'
import { conflict, notFound } from './errors.js'
import { defaultSettings } from './jsonStore.js'
import { makeBookingReference } from '../lib/ids.js'
import type {
  BookingStatus,
  CreateBookingInput,
  CreateNewsInput,
  CreateServiceInput,
  DataStore,
  NewsType,
  SiteSettingsRecord,
  UpdateNewsInput,
  UpdateServiceInput,
} from './storeTypes.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const settingsPath = path.resolve(here, '../../data/settings.json')

function mapService(s: {
  id: string
  slug: string
  category: string
  titleFr: string
  titleEn: string
  summaryFr: string
  summaryEn: string
  descriptionFr: string
  descriptionEn: string
  audienceFr: string
  audienceEn: string
  outcomesFr: string
  outcomesEn: string
  isActive: boolean
  ctaLabelFr: string
  ctaLabelEn: string
  createdAt: Date
  updatedAt: Date
}) {
  return {
    ...s,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  }
}

function mapNews(n: {
  id: string
  slug: string
  type: NewsType
  titleFr: string
  titleEn: string
  excerptFr: string
  excerptEn: string
  bodyFr: string
  bodyEn: string
  isPublished: boolean
  publishedAt: Date | null
  createdAt: Date
  updatedAt: Date
}) {
  return {
    ...n,
    publishedAt: n.publishedAt?.toISOString() ?? null,
    createdAt: n.createdAt.toISOString(),
    updatedAt: n.updatedAt.toISOString(),
  }
}

export class PrismaStore implements DataStore {
  constructor(private readonly prisma: PrismaClient) {}

  async ping(): Promise<boolean> {
    await this.prisma.$queryRaw`SELECT 1`
    return true
  }

  async listActiveServices() {
    const rows = await this.prisma.service.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'asc' },
    })
    return rows.map(mapService)
  }

  async listAllServices() {
    const rows = await this.prisma.service.findMany({
      orderBy: { createdAt: 'asc' },
    })
    return rows.map(mapService)
  }

  async getActiveServiceBySlug(slug: string) {
    const row = await this.prisma.service.findFirst({ where: { slug, isActive: true } })
    return row ? mapService(row) : null
  }

  async createService(input: CreateServiceInput) {
    const existing = await this.prisma.service.findUnique({ where: { slug: input.slug } })
    if (existing) throw conflict(`Un service avec le slug "${input.slug}" existe déjà.`)
    const row = await this.prisma.service.create({ data: input })
    return mapService(row)
  }

  async updateService(id: string, input: UpdateServiceInput) {
    const existing = await this.prisma.service.findUnique({ where: { id } })
    if (!existing) throw notFound('Service introuvable')
    if (input.slug && input.slug !== existing.slug) {
      const taken = await this.prisma.service.findUnique({ where: { slug: input.slug } })
      if (taken) throw conflict(`Un service avec le slug "${input.slug}" existe déjà.`)
    }
    const row = await this.prisma.service.update({ where: { id }, data: input })
    return mapService(row)
  }

  async deleteService(id: string) {
    const existing = await this.prisma.service.findUnique({ where: { id } })
    if (!existing) throw notFound('Service introuvable')
    const bookingCount = await this.prisma.booking.count({ where: { serviceId: id } })
    if (bookingCount > 0) {
      throw conflict('Ce service est lié à des candidatures existantes. Désactivez-le plutôt que de le supprimer.')
    }
    await this.prisma.service.delete({ where: { id } })
  }

  async listPublishedNews(type?: NewsType) {
    const rows = await this.prisma.news.findMany({
      where: { isPublished: true, ...(type ? { type } : {}) },
      orderBy: { publishedAt: 'desc' },
    })
    return rows.map(mapNews)
  }

  async listAllNews() {
    const rows = await this.prisma.news.findMany({
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
    })
    return rows.map(mapNews)
  }

  async getPublishedNewsBySlug(slug: string) {
    const n = await this.prisma.news.findFirst({ where: { slug, isPublished: true } })
    return n ? mapNews(n) : null
  }

  async createNews(input: CreateNewsInput) {
    const existing = await this.prisma.news.findUnique({ where: { slug: input.slug } })
    if (existing) throw conflict(`Une actualité avec le slug "${input.slug}" existe déjà.`)
    const publishedAt = input.isPublished
      ? input.publishedAt
        ? new Date(input.publishedAt)
        : new Date()
      : input.publishedAt
        ? new Date(input.publishedAt)
        : null
    const row = await this.prisma.news.create({
      data: {
        ...input,
        publishedAt,
      },
    })
    return mapNews(row)
  }

  async updateNews(id: string, input: UpdateNewsInput) {
    const existing = await this.prisma.news.findUnique({ where: { id } })
    if (!existing) throw notFound('Actualité introuvable')
    if (input.slug && input.slug !== existing.slug) {
      const taken = await this.prisma.news.findUnique({ where: { slug: input.slug } })
      if (taken) throw conflict(`Une actualité avec le slug "${input.slug}" existe déjà.`)
    }
    const nextPublished = input.isPublished ?? existing.isPublished
    const publishedAt = nextPublished
      ? input.publishedAt
        ? new Date(input.publishedAt)
        : existing.publishedAt ?? new Date()
      : input.publishedAt === null
        ? null
        : input.publishedAt
          ? new Date(input.publishedAt)
          : null
    const row = await this.prisma.news.update({
      where: { id },
      data: {
        ...input,
        publishedAt,
      },
    })
    return mapNews(row)
  }

  async deleteNews(id: string) {
    const existing = await this.prisma.news.findUnique({ where: { id } })
    if (!existing) throw notFound('Actualité introuvable')
    await this.prisma.news.delete({ where: { id } })
  }

  async createBooking(input: CreateBookingInput) {
    const service = await this.prisma.service.findFirst({
      where: { slug: input.serviceSlug, isActive: true },
    })
    if (!service) throw notFound('Service introuvable ou inactif')

    const email = input.email.toLowerCase()
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
    const duplicate = await this.prisma.booking.findFirst({
      where: { email, serviceId: service.id, createdAt: { gt: since } },
    })
    if (duplicate) {
      throw conflict('Une demande pour ce service a déjà été envoyée avec cet e-mail au cours des dernières 24 heures.')
    }

    const booking = await this.prisma.booking.create({
      data: {
        reference: makeBookingReference(),
        serviceId: service.id,
        fullName: input.fullName,
        email,
        phone: input.phone,
        country: input.country,
        profile: input.profile,
        sector: input.sector,
        message: input.message,
      },
    })
    return {
      ...booking,
      phone: booking.phone,
      sector: booking.sector,
      createdAt: booking.createdAt.toISOString(),
      serviceTitleFr: service.titleFr,
      serviceTitleEn: service.titleEn,
    }
  }

  async getBookingByReference(reference: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { reference },
      include: { service: true },
    })
    if (!booking) return null
    return {
      id: booking.id,
      reference: booking.reference,
      serviceId: booking.serviceId,
      fullName: booking.fullName,
      email: booking.email,
      phone: booking.phone,
      country: booking.country,
      profile: booking.profile,
      sector: booking.sector,
      message: booking.message,
      status: booking.status,
      createdAt: booking.createdAt.toISOString(),
      serviceTitleFr: booking.service.titleFr,
      serviceTitleEn: booking.service.titleEn,
    }
  }

  async listBookings() {
    const rows = await this.prisma.booking.findMany({
      include: { service: true },
      orderBy: { createdAt: 'desc' },
    })
    return rows.map((b) => ({
      id: b.id,
      reference: b.reference,
      serviceId: b.serviceId,
      fullName: b.fullName,
      email: b.email,
      phone: b.phone,
      country: b.country,
      profile: b.profile,
      sector: b.sector,
      message: b.message,
      status: b.status,
      createdAt: b.createdAt.toISOString(),
      serviceTitleFr: b.service.titleFr,
      serviceSlug: b.service.slug,
    }))
  }

  async updateBookingStatus(id: string, status: BookingStatus) {
    const existing = await this.prisma.booking.findUnique({ where: { id } })
    if (!existing) throw notFound('Dossier introuvable')
    const b = await this.prisma.booking.update({
      where: { id },
      data: { status },
      include: { service: true },
    })
    return {
      id: b.id,
      reference: b.reference,
      serviceId: b.serviceId,
      fullName: b.fullName,
      email: b.email,
      phone: b.phone,
      country: b.country,
      profile: b.profile,
      sector: b.sector,
      message: b.message,
      status: b.status,
      createdAt: b.createdAt.toISOString(),
      serviceTitleFr: b.service.titleFr,
      serviceSlug: b.service.slug,
    }
  }

  async deleteBooking(id: string) {
    const existing = await this.prisma.booking.findUnique({ where: { id } })
    if (!existing) throw notFound('Dossier introuvable')
    await this.prisma.booking.delete({ where: { id } })
  }

  async subscribe(email: string, source: string) {
    const normalized = email.toLowerCase()
    const existing = await this.prisma.subscriber.findUnique({ where: { email: normalized } })
    if (existing) {
      if (!existing.isActive) {
        await this.prisma.subscriber.update({
          where: { email: normalized },
          data: { isActive: true, consentAt: new Date(), source },
        })
      }
      return { created: false }
    }
    await this.prisma.subscriber.create({
      data: { email: normalized, consentAt: new Date(), source },
    })
    return { created: true }
  }

  async listSubscribers() {
    const rows = await this.prisma.subscriber.findMany({ orderBy: { createdAt: 'desc' } })
    return rows.map((s) => ({
      ...s,
      consentAt: s.consentAt.toISOString(),
      createdAt: s.createdAt.toISOString(),
    }))
  }

  async deleteSubscriber(id: string) {
    const existing = await this.prisma.subscriber.findUnique({ where: { id } })
    if (!existing) throw notFound('Abonné introuvable')
    await this.prisma.subscriber.delete({ where: { id } })
  }

  async createContact(input: { fullName: string; email: string; subject: string; message: string }) {
    const row = await this.prisma.contactMessage.create({
      data: { ...input, email: input.email.toLowerCase() },
    })
    return { ...row, createdAt: row.createdAt.toISOString() }
  }

  async listContacts() {
    const rows = await this.prisma.contactMessage.findMany({ orderBy: { createdAt: 'desc' } })
    return rows.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() }))
  }

  async deleteContact(id: string) {
    const existing = await this.prisma.contactMessage.findUnique({ where: { id } })
    if (!existing) throw notFound('Message introuvable')
    await this.prisma.contactMessage.delete({ where: { id } })
  }

  async getSettings(): Promise<SiteSettingsRecord> {
    if (!existsSync(settingsPath)) return defaultSettings()
    const raw = JSON.parse(readFileSync(settingsPath, 'utf8')) as Partial<SiteSettingsRecord>
    return { ...defaultSettings(), ...raw }
  }

  async updateSettings(input: Partial<Omit<SiteSettingsRecord, 'updatedAt'>>): Promise<SiteSettingsRecord> {
    mkdirSync(path.dirname(settingsPath), { recursive: true })
    const next: SiteSettingsRecord = {
      ...(await this.getSettings()),
      ...input,
      updatedAt: new Date().toISOString(),
    }
    writeFileSync(settingsPath, JSON.stringify(next, null, 2), 'utf8')
    return next
  }
}
