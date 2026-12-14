import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { conflict, notFound } from './errors.js'
import { makeBookingReference, newId } from '../lib/ids.js'
import type {
  BookingRecord,
  BookingStatus,
  ContactRecord,
  CreateBookingInput,
  CreateNewsInput,
  CreateServiceInput,
  DataStore,
  NewsRecord,
  NewsType,
  ServiceRecord,
  SiteSettingsRecord,
  SubscriberRecord,
  UpdateNewsInput,
  UpdateServiceInput,
} from './storeTypes.js'

interface Catalog {
  services: ServiceRecord[]
  news: NewsRecord[]
}

interface Runtime {
  services: ServiceRecord[]
  news: NewsRecord[]
  bookings: BookingRecord[]
  subscribers: SubscriberRecord[]
  contacts: ContactRecord[]
  settings?: SiteSettingsRecord
}

const here = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.resolve(here, '../../data')
const catalogPath = path.join(dataDir, 'catalog.json')
const runtimePath = path.join(dataDir, 'runtime.json')

function nowIso(): string {
  return new Date().toISOString()
}

export function defaultSettings(): SiteSettingsRecord {
  return {
    heroKickerFr: '',
    heroKickerEn: '',
    heroTitleFr: '',
    heroTitleEn: '',
    heroSubtitleFr: '',
    heroSubtitleEn: '',
    heroProofFr: '',
    heroProofEn: '',
    announcementBannerFr: '',
    announcementBannerEn: '',
    announcementHref: '',
    updatedAt: nowIso(),
  }
}

function stampServices(raw: Catalog['services']): ServiceRecord[] {
  const t = nowIso()
  return raw.map((s) => ({
    ...s,
    createdAt: s.createdAt ?? t,
    updatedAt: s.updatedAt ?? t,
  }))
}

function stampNews(raw: Catalog['news']): NewsRecord[] {
  const t = nowIso()
  return raw.map((n) => ({
    ...n,
    createdAt: n.createdAt ?? t,
    updatedAt: n.updatedAt ?? t,
  }))
}

export class JsonStore implements DataStore {
  private runtime!: Runtime
  private readonly filePath: string

  constructor(customRuntimePath?: string) {
    this.filePath = customRuntimePath ?? runtimePath
  }

  init(): void {
    mkdirSync(path.dirname(this.filePath), { recursive: true })
    const catalog = JSON.parse(readFileSync(catalogPath, 'utf8')) as Catalog
    if (!existsSync(this.filePath)) {
      this.runtime = {
        services: stampServices(catalog.services),
        news: stampNews(catalog.news),
        bookings: [],
        subscribers: [],
        contacts: [],
        settings: defaultSettings(),
      }
      this.persist()
      return
    }
    const existing = JSON.parse(readFileSync(this.filePath, 'utf8')) as Partial<Runtime>
    this.runtime = {
      services:
        Array.isArray(existing.services) && existing.services.length > 0
          ? stampServices(existing.services)
          : stampServices(catalog.services),
      news:
        Array.isArray(existing.news) && existing.news.length > 0
          ? stampNews(existing.news)
          : stampNews(catalog.news),
      bookings: Array.isArray(existing.bookings) ? existing.bookings : [],
      subscribers: Array.isArray(existing.subscribers) ? existing.subscribers : [],
      contacts: Array.isArray(existing.contacts) ? existing.contacts : [],
      settings: { ...defaultSettings(), ...(existing.settings ?? {}) },
    }
    this.persist()
  }

  private persist(): void {
    writeFileSync(this.filePath, JSON.stringify(this.runtime, null, 2), 'utf8')
  }

  async ping(): Promise<boolean> {
    return true
  }

  async listActiveServices(): Promise<ServiceRecord[]> {
    return this.runtime.services.filter((s) => s.isActive)
  }

  async listAllServices(): Promise<ServiceRecord[]> {
    return this.runtime.services.slice()
  }

  async getActiveServiceBySlug(slug: string): Promise<ServiceRecord | null> {
    return this.runtime.services.find((s) => s.slug === slug && s.isActive) ?? null
  }

  async createService(input: CreateServiceInput): Promise<ServiceRecord> {
    if (this.runtime.services.some((s) => s.slug === input.slug)) {
      throw conflict(`Un service avec le slug "${input.slug}" existe déjà.`)
    }
    const t = nowIso()
    const record: ServiceRecord = {
      id: `svc_${newId().slice(0, 8)}`,
      ...input,
      createdAt: t,
      updatedAt: t,
    }
    this.runtime.services.push(record)
    this.persist()
    return record
  }

  async updateService(id: string, input: UpdateServiceInput): Promise<ServiceRecord> {
    const idx = this.runtime.services.findIndex((s) => s.id === id)
    if (idx === -1) throw notFound('Service introuvable')
    const current = this.runtime.services[idx]!
    if (input.slug && input.slug !== current.slug && this.runtime.services.some((s) => s.slug === input.slug)) {
      throw conflict(`Un service avec le slug "${input.slug}" existe déjà.`)
    }
    const updated: ServiceRecord = {
      ...current,
      ...input,
      id: current.id,
      createdAt: current.createdAt,
      updatedAt: nowIso(),
    }
    this.runtime.services[idx] = updated
    this.persist()
    return updated
  }

  async deleteService(id: string): Promise<void> {
    const idx = this.runtime.services.findIndex((s) => s.id === id)
    if (idx === -1) throw notFound('Service introuvable')
    if (this.runtime.bookings.some((b) => b.serviceId === id)) {
      throw conflict('Ce service est lié à des candidatures existantes. Désactivez-le plutôt que de le supprimer.')
    }
    this.runtime.services.splice(idx, 1)
    this.persist()
  }

  async listPublishedNews(type?: NewsType): Promise<NewsRecord[]> {
    return this.runtime.news
      .filter((n) => n.isPublished)
      .filter((n) => (type ? n.type === type : true))
      .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
  }

  async listAllNews(): Promise<NewsRecord[]> {
    return this.runtime.news
      .slice()
      .sort((a, b) => (b.publishedAt ?? b.createdAt).localeCompare(a.publishedAt ?? a.createdAt))
  }

  async getPublishedNewsBySlug(slug: string): Promise<NewsRecord | null> {
    return this.runtime.news.find((n) => n.slug === slug && n.isPublished) ?? null
  }

  async createNews(input: CreateNewsInput): Promise<NewsRecord> {
    if (this.runtime.news.some((n) => n.slug === input.slug)) {
      throw conflict(`Une actualité avec le slug "${input.slug}" existe déjà.`)
    }
    const t = nowIso()
    const record: NewsRecord = {
      id: `news_${newId().slice(0, 8)}`,
      ...input,
      publishedAt: input.isPublished ? (input.publishedAt ?? t) : input.publishedAt ?? null,
      createdAt: t,
      updatedAt: t,
    }
    this.runtime.news.push(record)
    this.persist()
    return record
  }

  async updateNews(id: string, input: UpdateNewsInput): Promise<NewsRecord> {
    const idx = this.runtime.news.findIndex((n) => n.id === id)
    if (idx === -1) throw notFound('Actualité introuvable')
    const current = this.runtime.news[idx]!
    if (input.slug && input.slug !== current.slug && this.runtime.news.some((n) => n.slug === input.slug)) {
      throw conflict(`Une actualité avec le slug "${input.slug}" existe déjà.`)
    }
    const nextPublished = input.isPublished ?? current.isPublished
    const updated: NewsRecord = {
      ...current,
      ...input,
      id: current.id,
      publishedAt: nextPublished ? (input.publishedAt ?? current.publishedAt ?? nowIso()) : (input.publishedAt ?? null),
      createdAt: current.createdAt,
      updatedAt: nowIso(),
    }
    this.runtime.news[idx] = updated
    this.persist()
    return updated
  }

  async deleteNews(id: string): Promise<void> {
    const idx = this.runtime.news.findIndex((n) => n.id === id)
    if (idx === -1) throw notFound('Actualité introuvable')
    this.runtime.news.splice(idx, 1)
    this.persist()
  }

  async createBooking(input: CreateBookingInput) {
    const service = await this.getActiveServiceBySlug(input.serviceSlug)
    if (!service) throw notFound('Service introuvable ou inactif')

    const email = input.email.toLowerCase()
    const dayAgo = Date.now() - 24 * 60 * 60 * 1000
    const duplicate = this.runtime.bookings.some(
      (b) => b.email === email && b.serviceId === service.id && Date.parse(b.createdAt) > dayAgo,
    )
    if (duplicate) {
      throw conflict('Une demande pour ce service a déjà été envoyée avec cet e-mail au cours des dernières 24 heures.')
    }

    const booking: BookingRecord = {
      id: newId(),
      reference: makeBookingReference(),
      serviceId: service.id,
      fullName: input.fullName,
      email,
      phone: input.phone ?? null,
      country: input.country,
      profile: input.profile,
      sector: input.sector ?? null,
      message: input.message,
      status: 'new',
      createdAt: nowIso(),
    }
    this.runtime.bookings.push(booking)
    this.persist()
    return { ...booking, serviceTitleFr: service.titleFr, serviceTitleEn: service.titleEn }
  }

  async getBookingByReference(reference: string) {
    const booking = this.runtime.bookings.find((b) => b.reference === reference)
    if (!booking) return null
    const service = this.runtime.services.find((s) => s.id === booking.serviceId)
    return {
      ...booking,
      serviceTitleFr: service?.titleFr ?? '',
      serviceTitleEn: service?.titleEn ?? '',
    }
  }

  async listBookings() {
    return this.runtime.bookings
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((b) => {
        const service = this.runtime.services.find((s) => s.id === b.serviceId)
        return {
          ...b,
          serviceTitleFr: service?.titleFr ?? '',
          serviceSlug: service?.slug ?? '',
        }
      })
  }

  async updateBookingStatus(id: string, status: BookingStatus) {
    const idx = this.runtime.bookings.findIndex((b) => b.id === id)
    if (idx === -1) throw notFound('Dossier introuvable')
    const current = this.runtime.bookings[idx]!
    const updated: BookingRecord = { ...current, status }
    this.runtime.bookings[idx] = updated
    this.persist()
    const service = this.runtime.services.find((s) => s.id === updated.serviceId)
    return {
      ...updated,
      serviceTitleFr: service?.titleFr ?? '',
      serviceSlug: service?.slug ?? '',
    }
  }

  async deleteBooking(id: string): Promise<void> {
    const idx = this.runtime.bookings.findIndex((b) => b.id === id)
    if (idx === -1) throw notFound('Dossier introuvable')
    this.runtime.bookings.splice(idx, 1)
    this.persist()
  }

  async subscribe(email: string, source: string) {
    const normalized = email.toLowerCase()
    const existing = this.runtime.subscribers.find((s) => s.email === normalized)
    if (existing) {
      if (!existing.isActive) {
        existing.isActive = true
        existing.consentAt = nowIso()
        this.persist()
        return { created: false }
      }
      return { created: false }
    }
    this.runtime.subscribers.push({
      id: newId(),
      email: normalized,
      consentAt: nowIso(),
      source,
      isActive: true,
      createdAt: nowIso(),
    })
    this.persist()
    return { created: true }
  }

  async listSubscribers(): Promise<SubscriberRecord[]> {
    return this.runtime.subscribers.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  async deleteSubscriber(id: string): Promise<void> {
    const idx = this.runtime.subscribers.findIndex((s) => s.id === id)
    if (idx === -1) throw notFound('Abonné introuvable')
    this.runtime.subscribers.splice(idx, 1)
    this.persist()
  }

  async createContact(input: { fullName: string; email: string; subject: string; message: string }) {
    const row: ContactRecord = {
      id: newId(),
      fullName: input.fullName,
      email: input.email.toLowerCase(),
      subject: input.subject,
      message: input.message,
      createdAt: nowIso(),
    }
    this.runtime.contacts.push(row)
    this.persist()
    return row
  }

  async listContacts(): Promise<ContactRecord[]> {
    return this.runtime.contacts.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  async deleteContact(id: string): Promise<void> {
    const idx = this.runtime.contacts.findIndex((c) => c.id === id)
    if (idx === -1) throw notFound('Message introuvable')
    this.runtime.contacts.splice(idx, 1)
    this.persist()
  }

  async getSettings(): Promise<SiteSettingsRecord> {
    if (!this.runtime.settings) {
      this.runtime.settings = defaultSettings()
      this.persist()
    }
    return this.runtime.settings
  }

  async updateSettings(input: Partial<Omit<SiteSettingsRecord, 'updatedAt'>>): Promise<SiteSettingsRecord> {
    const next: SiteSettingsRecord = {
      ...(await this.getSettings()),
      ...input,
      updatedAt: nowIso(),
    }
    this.runtime.settings = next
    this.persist()
    return next
  }
}
