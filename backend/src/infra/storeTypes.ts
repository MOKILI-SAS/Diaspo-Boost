export type ProfileType =
  | 'diaspora'
  | 'porteur_projet'
  | 'institution'
  | 'partenaire'
  | 'media'

export type BookingStatus = 'new' | 'in_review' | 'contacted' | 'closed'
export type NewsType = 'communique' | 'alerte'

export interface LocalizedText {
  fr: string
  en: string
}

export interface ServiceRecord {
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

export interface NewsRecord {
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
  publishedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface EditionRecord {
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

export interface BilanSectionRecord {
  heading: LocalizedText
  paragraphs: LocalizedText[]
}

export interface BilanRecord {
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
  sections: BilanSectionRecord[]
  sortOrder?: number
  createdAt: string
  updatedAt: string
}

export interface BookingRecord {
  id: string
  reference: string
  serviceId: string
  fullName: string
  email: string
  phone: string | null
  country: string
  profile: ProfileType
  sector: string | null
  message: string
  status: BookingStatus
  createdAt: string
}

export interface SubscriberRecord {
  id: string
  email: string
  consentAt: string
  source: string
  isActive: boolean
  createdAt: string
}

export interface ContactRecord {
  id: string
  fullName: string
  email: string
  subject: string
  message: string
  createdAt: string
}

export interface SiteSettingsRecord {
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

export type CreateServiceInput = Omit<ServiceRecord, 'id' | 'createdAt' | 'updatedAt'>
export type UpdateServiceInput = Partial<CreateServiceInput>

export type CreateNewsInput = Omit<NewsRecord, 'id' | 'createdAt' | 'updatedAt'>
export type UpdateNewsInput = Partial<CreateNewsInput>

export type CreateEditionInput = Omit<EditionRecord, 'createdAt' | 'updatedAt'>
export type UpdateEditionInput = Partial<Omit<EditionRecord, 'id' | 'createdAt' | 'updatedAt'>>

export type CreateBilanInput = Omit<BilanRecord, 'createdAt' | 'updatedAt'>
export type UpdateBilanInput = Partial<Omit<BilanRecord, 'createdAt' | 'updatedAt'>>

export interface CreateBookingInput {
  serviceSlug: string
  fullName: string
  email: string
  phone?: string
  country: string
  profile: ProfileType
  sector?: string
  message: string
}

export interface DataStore {
  ping(): Promise<boolean>
  listActiveServices(): Promise<ServiceRecord[]>
  listAllServices(): Promise<ServiceRecord[]>
  getActiveServiceBySlug(slug: string): Promise<ServiceRecord | null>
  createService(input: CreateServiceInput): Promise<ServiceRecord>
  updateService(id: string, input: UpdateServiceInput): Promise<ServiceRecord>
  deleteService(id: string): Promise<void>
  listPublishedNews(type?: NewsType): Promise<NewsRecord[]>
  listAllNews(): Promise<NewsRecord[]>
  getPublishedNewsBySlug(slug: string): Promise<NewsRecord | null>
  createNews(input: CreateNewsInput): Promise<NewsRecord>
  updateNews(id: string, input: UpdateNewsInput): Promise<NewsRecord>
  deleteNews(id: string): Promise<void>
  listEditions(): Promise<EditionRecord[]>
  createEdition(input: CreateEditionInput): Promise<EditionRecord>
  updateEdition(id: string, input: UpdateEditionInput): Promise<EditionRecord>
  deleteEdition(id: string): Promise<void>
  listBilans(): Promise<BilanRecord[]>
  getBilanBySlug(slug: string): Promise<BilanRecord | null>
  createBilan(input: CreateBilanInput): Promise<BilanRecord>
  updateBilan(slug: string, input: UpdateBilanInput): Promise<BilanRecord>
  deleteBilan(slug: string): Promise<void>
  createBooking(input: CreateBookingInput): Promise<BookingRecord & { serviceTitleFr: string; serviceTitleEn: string }>
  getBookingByReference(reference: string): Promise<(BookingRecord & { serviceTitleFr: string; serviceTitleEn: string }) | null>
  listBookings(): Promise<(BookingRecord & { serviceTitleFr: string; serviceSlug: string })[]>
  updateBookingStatus(
    id: string,
    status: BookingStatus,
  ): Promise<BookingRecord & { serviceTitleFr: string; serviceSlug: string }>
  deleteBooking(id: string): Promise<void>
  subscribe(email: string, source: string): Promise<{ created: boolean }>
  listSubscribers(): Promise<SubscriberRecord[]>
  deleteSubscriber(id: string): Promise<void>
  createContact(input: { fullName: string; email: string; subject: string; message: string }): Promise<ContactRecord>
  listContacts(): Promise<ContactRecord[]>
  deleteContact(id: string): Promise<void>
  getSettings(): Promise<SiteSettingsRecord>
  updateSettings(input: Partial<Omit<SiteSettingsRecord, 'updatedAt'>>): Promise<SiteSettingsRecord>
}
