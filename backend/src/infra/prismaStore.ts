import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PrismaClient } from '@prisma/client'
import { conflict, notFound } from './errors.js'
import { defaultSettings, loadDefaultCatalog, stampBilans, stampEditions } from './jsonStore.js'
import { makeBookingReference } from '../lib/ids.js'
import type {
  BilanRecord,
  BookingStatus,
  CreateBilanInput,
  CreateBookingInput,
  CreateEditionInput,
  CreateNewsInput,
  CreateServiceInput,
  DataStore,
  EditionRecord,
  NewsType,
  SiteSettingsRecord,
  UpdateBilanInput,
  UpdateEditionInput,
  UpdateNewsInput,
  UpdateServiceInput,
} from './storeTypes.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const extraPath = path.resolve(here, '../../data/cms-extra.json')

interface CmsExtraData {
  settings: SiteSettingsRecord
  editions: EditionRecord[]
  bilans: BilanRecord[]
}

function readCmsExtra(): CmsExtraData {
  const catalog = loadDefaultCatalog()
  if (!existsSync(extraPath)) {
    const initial: CmsExtraData = {
      settings: defaultSettings(),
      editions: stampEditions(catalog.editions),
      bilans: stampBilans(catalog.bilans),
    }
    mkdirSync(path.dirname(extraPath), { recursive: true })
    writeFileSync(extraPath, JSON.stringify(initial, null, 2), 'utf8')
    return initial
  }
  const raw = JSON.parse(readFileSync(extraPath, 'utf8')) as Partial<CmsExtraData>
  return {
    settings: { ...defaultSettings(), ...(raw.settings ?? {}) },
    editions:
      Array.isArray(raw.editions) && raw.editions.length > 0
        ? stampEditions(raw.editions)
        : stampEditions(catalog.editions),
    bilans:
      Array.isArray(raw.bilans) && raw.bilans.length > 0
        ? stampBilans(raw.bilans)
        : stampBilans(catalog.bilans),
  }
}

function writeCmsExtra(data: CmsExtraData): void {
  mkdirSync(path.dirname(extraPath), { recursive: true })
  writeFileSync(extraPath, JSON.stringify(data, null, 2), 'utf8')
}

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
    const { image: _ignoredImage, ...prismaFields } = input
    const row = await this.prisma.service.create({ data: prismaFields })
    return mapService(row)
  }

  async updateService(id: string, input: UpdateServiceInput) {
    const existing = await this.prisma.service.findUnique({ where: { id } })
    if (!existing) throw notFound('Service introuvable')
    if (input.slug && input.slug !== existing.slug) {
      const taken = await this.prisma.service.findUnique({ where: { slug: input.slug } })
      if (taken) throw conflict(`Un service avec le slug "${input.slug}" existe déjà.`)
    }
    const { image: _ignoredImage, ...prismaFields } = input
    const row = await this.prisma.service.update({ where: { id }, data: prismaFields })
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

  async listEditions(): Promise<EditionRecord[]> {
    const extra = readCmsExtra()
    return extra.editions.slice().sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999))
  }

  async createEdition(input: CreateEditionInput): Promise<EditionRecord> {
    const extra = readCmsExtra()
    if (extra.editions.some((e) => e.id === input.id)) {
      throw conflict(`Une édition avec l'identifiant "${input.id}" existe déjà.`)
    }
    const t = new Date().toISOString()
    const record: EditionRecord = {
      ...input,
      sortOrder: input.sortOrder ?? extra.editions.length + 1,
      createdAt: t,
      updatedAt: t,
    }
    extra.editions.push(record)
    writeCmsExtra(extra)
    return record
  }

  async updateEdition(id: string, input: UpdateEditionInput): Promise<EditionRecord> {
    const extra = readCmsExtra()
    const idx = extra.editions.findIndex((e) => e.id === id)
    if (idx === -1) throw notFound('Édition introuvable')
    const current = extra.editions[idx]!
    const updated: EditionRecord = {
      ...current,
      ...input,
      id: current.id,
      createdAt: current.createdAt,
      updatedAt: new Date().toISOString(),
    }
    extra.editions[idx] = updated
    writeCmsExtra(extra)
    return updated
  }

  async deleteEdition(id: string): Promise<void> {
    const extra = readCmsExtra()
    const idx = extra.editions.findIndex((e) => e.id === id)
    if (idx === -1) throw notFound('Édition introuvable')
    extra.editions.splice(idx, 1)
    writeCmsExtra(extra)
  }

  async listBilans(): Promise<BilanRecord[]> {
    const extra = readCmsExtra()
    return extra.bilans.slice().sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999))
  }

  async getBilanBySlug(slug: string): Promise<BilanRecord | null> {
    const extra = readCmsExtra()
    return extra.bilans.find((b) => b.slug === slug) ?? null
  }

  async createBilan(input: CreateBilanInput): Promise<BilanRecord> {
    const extra = readCmsExtra()
    if (extra.bilans.some((b) => b.slug === input.slug)) {
      throw conflict(`Un bilan avec le slug "${input.slug}" existe déjà.`)
    }
    const t = new Date().toISOString()
    const record: BilanRecord = {
      ...input,
      sortOrder: input.sortOrder ?? extra.bilans.length + 1,
      createdAt: t,
      updatedAt: t,
    }
    extra.bilans.push(record)
    writeCmsExtra(extra)
    return record
  }

  async updateBilan(slug: string, input: UpdateBilanInput): Promise<BilanRecord> {
    const extra = readCmsExtra()
    const idx = extra.bilans.findIndex((b) => b.slug === slug)
    if (idx === -1) throw notFound('Bilan introuvable')
    const current = extra.bilans[idx]!
    if (input.slug && input.slug !== current.slug && extra.bilans.some((b) => b.slug === input.slug)) {
      throw conflict(`Un bilan avec le slug "${input.slug}" existe déjà.`)
    }
    const updated: BilanRecord = {
      ...current,
      ...input,
      createdAt: current.createdAt,
      updatedAt: new Date().toISOString(),
    }
    extra.bilans[idx] = updated
    writeCmsExtra(extra)
    return updated
  }

  async deleteBilan(slug: string): Promise<void> {
    const extra = readCmsExtra()
    const idx = extra.bilans.findIndex((b) => b.slug === slug)
    if (idx === -1) throw notFound('Bilan introuvable')
    extra.bilans.splice(idx, 1)
    writeCmsExtra(extra)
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
    return readCmsExtra().settings
  }

  async updateSettings(input: Partial<Omit<SiteSettingsRecord, 'updatedAt'>>): Promise<SiteSettingsRecord> {
    const extra = readCmsExtra()
    extra.settings = {
      ...extra.settings,
      ...input,
      updatedAt: new Date().toISOString(),
    }
    writeCmsExtra(extra)
    return extra.settings
  }
}
