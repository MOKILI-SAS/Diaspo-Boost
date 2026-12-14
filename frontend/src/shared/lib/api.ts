import axios from 'axios'
import { BILANS, type BilanDoc } from '../../data/bilans'
import { EDITIONS, type Edition } from '../../data/editions'
import type { BookingCreated, BookingPublic, NewsDto, ServiceDto } from '../types/api'
import {
  makeReference,
  postNetlifyForm,
  readLocalBooking,
  saveLocalBooking,
  staticNews,
  staticNewsItem,
  staticService,
  staticServices,
} from './staticCatalog'

function liveBase(): string | null {
  const raw = import.meta.env.VITE_API_URL?.trim()
  if (!raw) return null
  return raw.replace(/\/$/, '')
}

const base = liveBase()

export const api = axios.create({
  baseURL: base ? `${base}/api/v1` : '/api/v1',
  timeout: 12000,
  headers: { 'Content-Type': 'application/json' },
})

function isJsonEnvelope(payload: unknown): payload is { data: unknown } {
  return typeof payload === 'object' && payload !== null && 'data' in payload
}

export function setApiLang(lang: string): void {
  api.defaults.headers.common['Accept-Language'] = lang
}

export async function fetchServices(): Promise<ServiceDto[]> {
  try {
    const { data } = await api.get<{ data: ServiceDto[] }>('/services')
    if (isJsonEnvelope(data) && Array.isArray(data.data)) return data.data
  } catch {
    /* fallback vers catalogue statique */
  }
  return staticServices()
}

export async function fetchService(slug: string): Promise<ServiceDto> {
  try {
    const { data } = await api.get<{ data: ServiceDto }>(`/services/${slug}`)
    if (isJsonEnvelope(data) && data.data) return data.data
  } catch {
    /* fallback vers catalogue statique */
  }
  const row = staticService(slug)
  if (!row) throw new Error('NOT_FOUND')
  return row
}

export async function fetchNews(type?: 'communique' | 'alerte'): Promise<NewsDto[]> {
  try {
    const { data } = await api.get<{ data: NewsDto[] }>('/news', { params: type ? { type } : undefined })
    if (isJsonEnvelope(data) && Array.isArray(data.data)) return data.data
  } catch {
    /* fallback vers catalogue statique */
  }
  return staticNews(type)
}

export async function fetchNewsItem(slug: string): Promise<NewsDto> {
  try {
    const { data } = await api.get<{ data: NewsDto }>(`/news/${slug}`)
    if (isJsonEnvelope(data) && data.data) return data.data
  } catch {
    /* fallback vers catalogue statique */
  }
  const row = staticNewsItem(slug)
  if (!row) throw new Error('NOT_FOUND')
  return row
}

export async function fetchEditions(): Promise<Edition[]> {
  try {
    const { data } = await api.get<{ data: Edition[] }>('/editions')
    if (isJsonEnvelope(data) && Array.isArray(data.data)) return data.data
  } catch {
    /* fallback vers données statiques */
  }
  return EDITIONS
}

export async function fetchBilans(): Promise<BilanDoc[]> {
  try {
    const { data } = await api.get<{ data: BilanDoc[] }>('/bilans')
    if (isJsonEnvelope(data) && Array.isArray(data.data)) return data.data
  } catch {
    /* fallback vers données statiques */
  }
  return BILANS
}

export async function fetchBilan(slug: string): Promise<BilanDoc> {
  try {
    const { data } = await api.get<{ data: BilanDoc }>(`/bilans/${slug}`)
    if (isJsonEnvelope(data) && data.data) return data.data
  } catch {
    /* fallback vers données statiques */
  }
  const row = BILANS.find((b) => b.slug === slug)
  if (!row) throw new Error('NOT_FOUND')
  return row
}

export async function createBooking(payload: Record<string, unknown>): Promise<BookingCreated> {
  try {
    const { data } = await api.post<BookingCreated>('/bookings', payload)
    if (data && typeof data === 'object' && 'reference' in data) return data
  } catch (err) {
    if (base && axios.isAxiosError(err) && err.response && err.response.status < 500) {
      throw err
    }
  }
  const createdAt = new Date().toISOString()
  const reference = makeReference()
  const service = staticService(String(payload.serviceSlug ?? ''))
  const serviceTitle = service?.title ?? String(payload.serviceSlug ?? '')
  try {
    await postNetlifyForm('booking', {
      reference,
      serviceSlug: String(payload.serviceSlug ?? ''),
      fullName: String(payload.fullName ?? ''),
      email: String(payload.email ?? ''),
      phone: String(payload.phone ?? ''),
      country: String(payload.country ?? ''),
      profile: String(payload.profile ?? ''),
      sector: String(payload.sector ?? ''),
      message: String(payload.message ?? ''),
    })
  } catch {
    /* Netlify Forms s’activent après le premier deploy ; la confirmation locale reste disponible. */
  }
  saveLocalBooking({
    reference,
    status: 'new',
    createdAt,
    fullName: String(payload.fullName ?? ''),
    email: String(payload.email ?? ''),
    country: String(payload.country ?? ''),
    profile: String(payload.profile ?? ''),
    sector: payload.sector ? String(payload.sector) : null,
    serviceTitle,
  })
  return { reference, serviceTitle, createdAt }
}

export async function fetchBooking(reference: string): Promise<BookingPublic> {
  try {
    const { data } = await api.get<{ data: BookingPublic }>(`/bookings/${reference}`)
    if (isJsonEnvelope(data) && data.data) return data.data
  } catch {
    /* fallback local */
  }
  const local = readLocalBooking(reference)
  if (!local) throw new Error('NOT_FOUND')
  return local
}

export async function subscribeNewsletter(email: string, consent: boolean): Promise<{ created: boolean }> {
  try {
    const { data } = await api.post<{ created: boolean }>('/newsletter', { email, consent, source: 'footer' })
    if (data && typeof data === 'object' && 'created' in data) return data
  } catch (err) {
    if (base && axios.isAxiosError(err) && err.response && err.response.status < 500) {
      throw err
    }
  }
  await postNetlifyForm('newsletter', { email, consent: consent ? 'true' : 'false' })
  return { created: true }
}

export async function submitRdv(payload: Record<string, unknown>): Promise<BookingCreated> {
  const createdAt = new Date().toISOString()
  const reference = makeReference()
  const service = staticService(String(payload.serviceSlug ?? 'accompagnement-investissement'))
  const serviceTitle = service?.title ?? 'Accompagnement projet'
  const fields = {
    reference,
    serviceSlug: String(payload.serviceSlug ?? ''),
    fullName: String(payload.fullName ?? ''),
    email: String(payload.email ?? ''),
    phone: String(payload.phone ?? ''),
    country: String(payload.country ?? ''),
    slot: String(payload.slot ?? ''),
    timeZone: String(payload.timeZone ?? ''),
    notifyEmail: payload.notifyEmail ? 'oui' : 'non',
    notifyWhatsapp: payload.notifyWhatsapp ? 'oui' : 'non',
    notifyTelegram: payload.notifyTelegram ? 'oui' : 'non',
    telegram: String(payload.telegram ?? ''),
    message: String(payload.message ?? ''),
  }
  try {
    const { data } = await api.post<BookingCreated>('/bookings', {
      ...payload,
      serviceSlug: payload.serviceSlug,
      consent: true,
    })
    if (data && typeof data === 'object' && 'reference' in data) return data
  } catch {
    /* fallback Netlify / local */
  }
  try {
    await postNetlifyForm('rdv', fields)
  } catch {
    /* Netlify Forms s’activent après le premier deploy. */
  }
  saveLocalBooking({
    reference,
    status: 'rdv',
    createdAt,
    fullName: fields.fullName,
    email: fields.email,
    country: fields.country,
    profile: 'porteur_projet',
    sector: fields.slot,
    serviceTitle,
  })
  return { reference, serviceTitle, createdAt }
}

export async function sendContact(payload: Record<string, unknown>): Promise<void> {
  try {
    const { data } = await api.post('/contact', payload)
    if (data && typeof data === 'object' && 'ok' in data) return
  } catch (err) {
    if (base && axios.isAxiosError(err) && err.response && err.response.status < 500) {
      throw err
    }
  }
  await postNetlifyForm('contact', {
    fullName: String(payload.fullName ?? ''),
    email: String(payload.email ?? ''),
    subject: String(payload.subject ?? ''),
    message: String(payload.message ?? ''),
  })
}

export interface SiteSettingsDto {
  heroKickerFr: string
  heroKickerEn: string
  heroTitleFr: string
  heroTitleEn: string
  heroSubtitleFr: string
  heroSubtitleEn: string
  heroProofFr: string
  heroProofEn: string
  announcementBannerFr: string
  announcementBannerEn: string
  announcementHref: string
  updatedAt: string
}

export async function fetchSiteSettings(): Promise<SiteSettingsDto | null> {
  try {
    const { data } = await api.get<{ data: SiteSettingsDto }>('/settings')
    if (isJsonEnvelope(data) && data.data) return data.data as SiteSettingsDto
  } catch {
    /* fallback par défaut locales */
  }
  return null
}
