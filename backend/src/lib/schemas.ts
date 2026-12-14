import { z } from 'zod'

export const profileEnum = z.enum([
  'diaspora',
  'porteur_projet',
  'institution',
  'partenaire',
  'media',
])

export const bookingStatusEnum = z.enum(['new', 'in_review', 'contacted', 'closed'])
export const newsTypeEnum = z.enum(['communique', 'alerte'])

const phoneRegex = /^\+?[0-9 ()./-]{7,20}$/
const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function optionalPhone(value: unknown) {
  if (value === undefined || value === null || value === '') return undefined
  return value
}

export const localizedTextSchema = z.object({
  fr: z.string().trim(),
  en: z.string().trim(),
})

export const bookingBodySchema = z.object({
  serviceSlug: z.string().trim().min(2).max(80),
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  phone: z.preprocess(optionalPhone, z.string().trim().regex(phoneRegex, 'Téléphone invalide').optional()),
  country: z.string().trim().min(2).max(80),
  profile: profileEnum,
  sector: z.preprocess(optionalPhone, z.string().trim().max(80).optional()),
  message: z.string().trim().min(20).max(2000),
  consent: z.literal(true),
})

export const bookingStatusBodySchema = z.object({
  status: bookingStatusEnum,
})

export const newsletterBodySchema = z.object({
  email: z.string().trim().email().max(180),
  consent: z.literal(true),
  source: z.string().trim().max(40).optional(),
})

export const contactBodySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(20).max(2000),
  consent: z.literal(true),
})

export const newsQuerySchema = z.object({
  type: newsTypeEnum.optional(),
  lang: z.enum(['fr', 'en']).optional(),
})

export const serviceBodySchema = z.object({
  slug: z.string().trim().min(2).max(80).regex(slugRegex, 'Slug invalide (minuscules, chiffres et tirets uniquement)'),
  category: z.string().trim().min(2).max(40),
  titleFr: z.string().trim().min(2).max(120),
  titleEn: z.string().trim().min(2).max(120),
  summaryFr: z.string().trim().min(5).max(280),
  summaryEn: z.string().trim().min(5).max(280),
  descriptionFr: z.string().trim().min(10).max(5000),
  descriptionEn: z.string().trim().min(10).max(5000),
  audienceFr: z.string().trim().min(3).max(1000),
  audienceEn: z.string().trim().min(3).max(1000),
  outcomesFr: z.string().trim().min(3).max(1000),
  outcomesEn: z.string().trim().min(3).max(1000),
  isActive: z.boolean().default(true),
  ctaLabelFr: z.string().trim().min(2).max(80),
  ctaLabelEn: z.string().trim().min(2).max(80),
  image: z.string().trim().max(300).optional(),
})

export const serviceUpdateSchema = serviceBodySchema.partial()

export const newsBodySchema = z.object({
  slug: z.string().trim().min(2).max(100).regex(slugRegex, 'Slug invalide (minuscules, chiffres et tirets uniquement)'),
  type: newsTypeEnum,
  titleFr: z.string().trim().min(2).max(180),
  titleEn: z.string().trim().min(2).max(180),
  excerptFr: z.string().trim().min(5).max(280),
  excerptEn: z.string().trim().min(5).max(280),
  bodyFr: z.string().trim().min(10).max(10000),
  bodyEn: z.string().trim().min(10).max(10000),
  isPublished: z.boolean().default(false),
  publishedAt: z.string().datetime().nullable().optional(),
})

export const newsUpdateSchema = newsBodySchema.partial()

export const editionBodySchema = z.object({
  id: z.string().trim().min(2).max(80).regex(slugRegex, 'Identifiant invalide (minuscules, chiffres et tirets uniquement)'),
  status: z.enum(['past', 'upcoming']),
  date: z.object({ fr: z.string().trim().min(2).max(120), en: z.string().trim().min(2).max(120) }),
  title: z.object({ fr: z.string().trim().min(2).max(220), en: z.string().trim().min(2).max(220) }),
  place: z.object({ fr: z.string().trim().min(2).max(220), en: z.string().trim().min(2).max(220) }),
  text: z.object({ fr: z.string().trim().min(5).max(2000), en: z.string().trim().min(5).max(2000) }),
  tags: z.array(localizedTextSchema).optional(),
  prices: localizedTextSchema.optional(),
  bilanSlug: z.string().trim().max(100).optional(),
  waLabel: z.string().trim().max(220).optional(),
  image: z.string().trim().max(300).default(''),
  imagePosition: z.string().trim().max(60).optional(),
  sortOrder: z.coerce.number().int().min(1).max(999).optional(),
})

export const editionUpdateSchema = editionBodySchema.omit({ id: true }).partial()

export const bilanSectionSchema = z.object({
  heading: z.object({ fr: z.string().trim().min(1).max(220), en: z.string().trim().min(1).max(220) }),
  paragraphs: z.array(localizedTextSchema).min(1),
})

export const bilanBodySchema = z.object({
  slug: z.string().trim().min(2).max(100).regex(slugRegex, 'Slug invalide (minuscules, chiffres et tirets uniquement)'),
  file: z.string().trim().min(1).max(300),
  image: z.string().trim().max(300).optional(),
  pages: z.coerce.number().int().min(0).max(2000).default(0),
  heavy: z.boolean().optional(),
  kicker: z.object({ fr: z.string().trim().min(2).max(120), en: z.string().trim().min(2).max(120) }),
  title: z.object({ fr: z.string().trim().min(2).max(260), en: z.string().trim().min(2).max(260) }),
  subtitle: z.object({ fr: z.string().trim().min(2).max(500), en: z.string().trim().min(2).max(500) }),
  meta: z.object({ fr: z.string().trim().min(2).max(120), en: z.string().trim().min(2).max(120) }),
  extractLead: z.object({ fr: z.string().trim().min(5).max(1500), en: z.string().trim().min(5).max(1500) }),
  sections: z.array(bilanSectionSchema).default([]),
  sortOrder: z.coerce.number().int().min(1).max(999).optional(),
})

export const bilanUpdateSchema = bilanBodySchema.partial()

export const siteSettingsUpdateSchema = z.object({
  heroKickerFr: z.string().trim().max(120).optional(),
  heroKickerEn: z.string().trim().max(120).optional(),
  heroTitleFr: z.string().trim().max(160).optional(),
  heroTitleEn: z.string().trim().max(160).optional(),
  heroSubtitleFr: z.string().trim().max(400).optional(),
  heroSubtitleEn: z.string().trim().max(400).optional(),
  heroProofFr: z.string().trim().max(180).optional(),
  heroProofEn: z.string().trim().max(180).optional(),
  announcementBannerFr: z.string().trim().max(240).optional(),
  announcementBannerEn: z.string().trim().max(240).optional(),
  announcementHref: z.string().trim().max(240).optional(),
})
