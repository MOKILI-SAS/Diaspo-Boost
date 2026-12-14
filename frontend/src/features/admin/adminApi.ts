import axios from 'axios'

export type BookingStatus = 'new' | 'in_review' | 'contacted' | 'closed'

export interface LocalizedText {
  fr: string
  en: string
}

export interface AdminOverview {
  bookingsTotal: number
  bookingsNew: number
  servicesActive: number
  servicesTotal: number
  newsPublished: number
  newsTotal: number
  editionsTotal?: number
  bilansTotal?: number
  contactsTotal: number
  subscribersTotal: number
  settingsUpdatedAt: string
}

export interface BookingItem {
  id: string
  reference: string
  serviceId: string
  serviceSlug: string
  serviceTitleFr?: string
  fullName: string
  email: string
  phone?: string | null
  country: string
  profile: string
  sector?: string | null
  message: string
  status: BookingStatus
  createdAt: string
}

export interface AdminServiceRecord {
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
  image?: string
  createdAt: string
  updatedAt: string
}

export interface AdminNewsRecord {
  id: string
  slug: string
  type: 'communique' | 'alerte'
  titleFr: string
  titleEn: string
  excerptFr: string
  excerptEn: string
  bodyFr: string
  bodyEn: string
  isPublished: boolean
  publishedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminEditionRecord {
  id: string
  status: 'past' | 'upcoming'
  date: LocalizedText
  title: LocalizedText
  place: LocalizedText
  text: LocalizedText
  tags?: LocalizedText[]
  prices?: LocalizedText
  bilanSlug?: string
  waLabel?: string
  image: string
  imagePosition?: string
  sortOrder?: number
  createdAt: string
  updatedAt: string
}

export interface AdminBilanSection {
  heading: LocalizedText
  paragraphs: LocalizedText[]
}

export interface AdminBilanRecord {
  slug: string
  file: string
  image?: string
  pages: number
  heavy?: boolean
  kicker: LocalizedText
  title: LocalizedText
  subtitle: LocalizedText
  meta: LocalizedText
  extractLead: LocalizedText
  sections: AdminBilanSection[]
  sortOrder?: number
  createdAt: string
  updatedAt: string
}

export interface MediaAssetItem {
  kind: 'image' | 'pdf'
  filename: string
  url: string
  size: number
  source: 'upload' | 'builtin'
  updatedAt: string
}

export interface AdminContactRecord {
  id: string
  fullName: string
  email: string
  subject: string
  message: string
  createdAt: string
}

export interface AdminSubscriberRecord {
  id: string
  email: string
  consentAt: string
  source: string
  isActive: boolean
  createdAt: string
}

export interface AdminSettingsRecord {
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

function getApiBase(): string {
  return import.meta.env.VITE_API_URL?.trim().replace(/\/$/, '') || ''
}

function authHeaders(token: string) {
  return {
    'x-admin-key': token,
    Authorization: `Bearer ${token}`,
  }
}

export function extractApiError(err: unknown, fallback = 'Une erreur est survenue.'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string; details?: { fieldErrors?: Record<string, string[]> } } | undefined
    if (data?.details?.fieldErrors) {
      const firstField = Object.entries(data.details.fieldErrors).find(([, errs]) => errs && errs.length > 0)
      if (firstField) return `${firstField[0]} : ${firstField[1][0]}`
    }
    if (data?.message) return data.message
  }
  if (err instanceof Error && err.message) return err.message
  return fallback
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
) {
  const escape = (val: string | number | boolean | null | undefined) => {
    const str = String(val ?? '').replace(/\r?\n/g, ' ')
    return `"${str.replace(/"/g, '""')}"`
  }
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n')
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export async function loginAdmin(email: string, password: string) {
  const { data } = await axios.post<{ success: boolean; token: string; email: string }>(
    `${getApiBase()}/api/v1/admin/login`,
    { email, password },
  )
  return data
}

export async function fetchOverview(token: string) {
  const { data } = await axios.get<{ data: AdminOverview }>(`${getApiBase()}/api/v1/admin/overview`, {
    headers: authHeaders(token),
  })
  return data.data
}

export async function fetchAdminBookings(token: string) {
  const { data } = await axios.get<{ data: BookingItem[] }>(`${getApiBase()}/api/v1/admin/bookings`, {
    headers: authHeaders(token),
  })
  return data.data
}

export async function patchBookingStatus(token: string, id: string, status: BookingStatus) {
  const { data } = await axios.patch<{ data: BookingItem }>(
    `${getApiBase()}/api/v1/admin/bookings/${id}`,
    { status },
    { headers: authHeaders(token) },
  )
  return data.data
}

export async function removeBooking(token: string, id: string) {
  await axios.delete(`${getApiBase()}/api/v1/admin/bookings/${id}`, { headers: authHeaders(token) })
}

export async function fetchAdminServices(token: string) {
  const { data } = await axios.get<{ data: AdminServiceRecord[] }>(`${getApiBase()}/api/v1/admin/services`, {
    headers: authHeaders(token),
  })
  return data.data
}

export async function createAdminService(
  token: string,
  payload: Omit<AdminServiceRecord, 'id' | 'createdAt' | 'updatedAt'>,
) {
  const { data } = await axios.post<{ data: AdminServiceRecord }>(`${getApiBase()}/api/v1/admin/services`, payload, {
    headers: authHeaders(token),
  })
  return data.data
}

export async function updateAdminService(
  token: string,
  id: string,
  payload: Partial<Omit<AdminServiceRecord, 'id' | 'createdAt' | 'updatedAt'>>,
) {
  const { data } = await axios.put<{ data: AdminServiceRecord }>(`${getApiBase()}/api/v1/admin/services/${id}`, payload, {
    headers: authHeaders(token),
  })
  return data.data
}

export async function deleteAdminService(token: string, id: string) {
  await axios.delete(`${getApiBase()}/api/v1/admin/services/${id}`, { headers: authHeaders(token) })
}

export async function fetchAdminNews(token: string) {
  const { data } = await axios.get<{ data: AdminNewsRecord[] }>(`${getApiBase()}/api/v1/admin/news`, {
    headers: authHeaders(token),
  })
  return data.data
}

export async function createAdminNews(
  token: string,
  payload: Omit<AdminNewsRecord, 'id' | 'createdAt' | 'updatedAt'>,
) {
  const { data } = await axios.post<{ data: AdminNewsRecord }>(`${getApiBase()}/api/v1/admin/news`, payload, {
    headers: authHeaders(token),
  })
  return data.data
}

export async function updateAdminNews(
  token: string,
  id: string,
  payload: Partial<Omit<AdminNewsRecord, 'id' | 'createdAt' | 'updatedAt'>>,
) {
  const { data } = await axios.put<{ data: AdminNewsRecord }>(`${getApiBase()}/api/v1/admin/news/${id}`, payload, {
    headers: authHeaders(token),
  })
  return data.data
}

export async function deleteAdminNews(token: string, id: string) {
  await axios.delete(`${getApiBase()}/api/v1/admin/news/${id}`, { headers: authHeaders(token) })
}

export async function fetchAdminEditions(token: string) {
  const { data } = await axios.get<{ data: AdminEditionRecord[] }>(`${getApiBase()}/api/v1/admin/editions`, {
    headers: authHeaders(token),
  })
  return data.data
}

export async function createAdminEdition(
  token: string,
  payload: Omit<AdminEditionRecord, 'createdAt' | 'updatedAt'>,
) {
  const { data } = await axios.post<{ data: AdminEditionRecord }>(`${getApiBase()}/api/v1/admin/editions`, payload, {
    headers: authHeaders(token),
  })
  return data.data
}

export async function updateAdminEdition(
  token: string,
  id: string,
  payload: Partial<Omit<AdminEditionRecord, 'id' | 'createdAt' | 'updatedAt'>>,
) {
  const { data } = await axios.put<{ data: AdminEditionRecord }>(`${getApiBase()}/api/v1/admin/editions/${id}`, payload, {
    headers: authHeaders(token),
  })
  return data.data
}

export async function deleteAdminEdition(token: string, id: string) {
  await axios.delete(`${getApiBase()}/api/v1/admin/editions/${id}`, { headers: authHeaders(token) })
}

export async function fetchAdminBilans(token: string) {
  const { data } = await axios.get<{ data: AdminBilanRecord[] }>(`${getApiBase()}/api/v1/admin/bilans`, {
    headers: authHeaders(token),
  })
  return data.data
}

export async function createAdminBilan(
  token: string,
  payload: Omit<AdminBilanRecord, 'createdAt' | 'updatedAt'>,
) {
  const { data } = await axios.post<{ data: AdminBilanRecord }>(`${getApiBase()}/api/v1/admin/bilans`, payload, {
    headers: authHeaders(token),
  })
  return data.data
}

export async function updateAdminBilan(
  token: string,
  slug: string,
  payload: Partial<Omit<AdminBilanRecord, 'createdAt' | 'updatedAt'>>,
) {
  const { data } = await axios.put<{ data: AdminBilanRecord }>(`${getApiBase()}/api/v1/admin/bilans/${slug}`, payload, {
    headers: authHeaders(token),
  })
  return data.data
}

export async function deleteAdminBilan(token: string, slug: string) {
  await axios.delete(`${getApiBase()}/api/v1/admin/bilans/${slug}`, { headers: authHeaders(token) })
}

export async function fetchMediaAssets(token: string) {
  const { data } = await axios.get<{ data: MediaAssetItem[] }>(`${getApiBase()}/api/v1/admin/media`, {
    headers: authHeaders(token),
  })
  return data.data
}

export async function uploadMediaFile(token: string, file: File, kind: 'image' | 'pdf') {
  const formData = new FormData()
  formData.append('file', file)
  const { data } = await axios.post<{ data: { url: string; filename: string; size: number; kind: 'image' | 'pdf' } }>(
    `${getApiBase()}/api/v1/admin/upload?kind=${kind}`,
    formData,
    {
      headers: {
        ...authHeaders(token),
        'Content-Type': 'multipart/form-data',
      },
    },
  )
  return data.data
}

export async function deleteMediaAsset(token: string, kind: 'images' | 'pdfs', filename: string) {
  await axios.delete(`${getApiBase()}/api/v1/admin/media/${kind}/${encodeURIComponent(filename)}`, {
    headers: authHeaders(token),
  })
}

export async function fetchAdminContacts(token: string) {
  const { data } = await axios.get<{ data: AdminContactRecord[] }>(`${getApiBase()}/api/v1/admin/contacts`, {
    headers: authHeaders(token),
  })
  return data.data
}

export async function deleteAdminContact(token: string, id: string) {
  await axios.delete(`${getApiBase()}/api/v1/admin/contacts/${id}`, { headers: authHeaders(token) })
}

export async function fetchAdminSubscribers(token: string) {
  const { data } = await axios.get<{ data: AdminSubscriberRecord[] }>(`${getApiBase()}/api/v1/admin/subscribers`, {
    headers: authHeaders(token),
  })
  return data.data
}

export async function deleteAdminSubscriber(token: string, id: string) {
  await axios.delete(`${getApiBase()}/api/v1/admin/subscribers/${id}`, { headers: authHeaders(token) })
}

export async function fetchAdminSettings(token: string) {
  const { data } = await axios.get<{ data: AdminSettingsRecord }>(`${getApiBase()}/api/v1/admin/settings`, {
    headers: authHeaders(token),
  })
  return data.data
}

export async function updateAdminSettings(
  token: string,
  payload: Partial<Omit<AdminSettingsRecord, 'updatedAt'>>,
) {
  const { data } = await axios.put<{ data: AdminSettingsRecord }>(`${getApiBase()}/api/v1/admin/settings`, payload, {
    headers: authHeaders(token),
  })
  return data.data
}
