import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { conflict, notFound } from './errors.js'
import { makeBookingReference, newId } from '../lib/ids.js'
import type {
  BilanRecord,
  BookingRecord,
  BookingStatus,
  ContactRecord,
  CreateBilanInput,
  CreateBookingInput,
  CreateEditionInput,
  CreateNewsInput,
  CreateServiceInput,
  DataStore,
  EditionRecord,
  NewsRecord,
  NewsType,
  ServiceRecord,
  SiteSettingsRecord,
  SubscriberRecord,
  UpdateBilanInput,
  UpdateEditionInput,
  UpdateNewsInput,
  UpdateServiceInput,
} from './storeTypes.js'

interface Catalog {
  services: ServiceRecord[]
  news: NewsRecord[]
  editions?: EditionRecord[]
  bilans?: BilanRecord[]
}

interface Runtime {
  services: ServiceRecord[]
  news: NewsRecord[]
  editions: EditionRecord[]
  bilans: BilanRecord[]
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

export function loadDefaultCatalog(): Catalog {
  return JSON.parse(readFileSync(catalogPath, 'utf8')) as Catalog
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

export function stampEditions(raw: EditionRecord[] | undefined): EditionRecord[] {
  const t = nowIso()
  return (raw ?? []).map((e, i) => ({
    ...e,
    sortOrder: e.sortOrder ?? i + 1,
    createdAt: e.createdAt ?? t,
    updatedAt: e.updatedAt ?? t,
  }))
}

export function stampBilans(raw: BilanRecord[] | undefined): BilanRecord[] {
  const t = nowIso()
  return (raw ?? []).map((b, i) => ({
    ...b,
    sortOrder: b.sortOrder ?? i + 1,
    createdAt: b.createdAt ?? t,
    updatedAt: b.updatedAt ?? t,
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
    const catalog = loadDefaultCatalog()
    if (!existsSync(this.filePath)) {
      this.runtime = {
        services: stampServices(catalog.services),
        news: stampNews(catalog.news),
        editions: stampEditions(catalog.editions),
        bilans: stampBilans(catalog.bilans),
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
      editions:
        Array.isArray(existing.editions) && existing.editions.length > 0
          ? stampEditions(existing.editions)
          : stampEditions(catalog.editions),
      bilans:
        Array.isArray(existing.bilans) && existing.bilans.length > 0
          ? stampBilans(existing.bilans)
          : stampBilans(catalog.bilans),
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

  async listEditions(): Promise<EditionRecord[]> {
    return this.runtime.editions.slice().sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999))
  }

  async createEdition(input: CreateEditionInput): Promise<EditionRecord> {
    if (this.runtime.editions.some((e) => e.id === input.id)) {
      throw conflict(`Une édition avec l'identifiant "${input.id}" existe déjà.`)
    }
    const t = nowIso()
    const record: EditionRecord = {
      ...input,
      sortOrder: input.sortOrder ?? this.runtime.editions.length + 1,
      createdAt: t,
      updatedAt: t,
    }
    this.runtime.editions.push(record)
    this.persist()
    return record
  }

  async updateEdition(id: string, input: UpdateEditionInput): Promise<EditionRecord> {
    const idx = this.runtime.editions.findIndex((e) => e.id === id)
    if (idx === -1) throw notFound('Édition introuvable')
    const current = this.runtime.editions[idx]!
    const updated: EditionRecord = {
      ...current,
      ...input,
      id: current.id,
      createdAt: current.createdAt,
      updatedAt: nowIso(),
    }
    this.runtime.editions[idx] = updated
    this.persist()
    return updated
  }

  async deleteEdition(id: string): Promise<void> {
    const idx = this.runtime.editions.findIndex((e) => e.id === id)
    if (idx === -1) throw notFound('Édition introuvable')
    this.runtime.editions.splice(idx, 1)
    this.persist()
  }

  async listBilans(): Promise<BilanRecord[]> {
    return this.runtime.bilans.slice().sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999))
  }

  async getBilanBySlug(slug: string): Promise<BilanRecord | null> {
    return this.runtime.bilans.find((b) => b.slug === slug) ?? null
  }

  async createBilan(input: CreateBilanInput): Promise<BilanRecord> {
    if (this.runtime.bilans.some((b) => b.slug === input.slug)) {
      throw conflict(`Un bilan avec le slug "${input.slug}" existe déjà.`)
    }
    const t = nowIso()
    const record: BilanRecord = {
      ...input,
      sortOrder: input.sortOrder ?? this.runtime.bilans.length + 1,
      createdAt: t,
      updatedAt: t,
    }
    this.runtime.bilans.push(record)
    this.persist()
    return record
  }

  async updateBilan(slug: string, input: UpdateBilanInput): Promise<BilanRecord> {
    const idx = this.runtime.bilans.findIndex((b) => b.slug === slug)
    if (idx === -1) throw notFound('Bilan introuvable')
    const current = this.runtime.bilans[idx]!
    if (input.slug && input.slug !== current.slug && this.runtime.bilans.some((b) => b.slug === input.slug)) {
      throw conflict(`Un bilan avec le slug "${input.slug}" existe déjà.`)
    }
    const updated: BilanRecord = {
      ...current,
      ...input,
      createdAt: current.createdAt,
      updatedAt: nowIso(),
    }
    this.runtime.bilans[idx] = updated
    this.persist()
    return updated
  }

  async deleteBilan(slug: string): Promise<void> {
    const idx = this.runtime.bilans.findIndex((b) => b.slug === slug)
    if (idx === -1) throw notFound('Bilan introuvable')
    this.runtime.bilans.splice(idx, 1)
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
