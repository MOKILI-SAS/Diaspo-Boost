import path from 'node:path'
import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import type { Env } from '../../infra/env.js'
import { badRequest, unauthorized } from '../../infra/errors.js'
import type { DataStore } from '../../infra/storeTypes.js'
import { deleteUploadedMedia, listAllMedia, uploadMiddleware } from '../../infra/uploads.js'
import { maskEmail } from '../../lib/ids.js'
import {
  bilanBodySchema,
  bilanUpdateSchema,
  bookingStatusBodySchema,
  editionBodySchema,
  editionUpdateSchema,
  newsBodySchema,
  newsUpdateSchema,
  serviceBodySchema,
  serviceUpdateSchema,
  siteSettingsUpdateSchema,
} from '../../lib/schemas.js'

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { code: 'RATE_LIMIT', message: 'Trop de tentatives de connexion. Réessayez dans quelques minutes.' },
})

export function adminRouter(store: DataStore, env: Env): Router {
  const router = Router()

  router.post('/login', loginLimiter, (req, res, next) => {
    try {
      const { email, password } = (req.body ?? {}) as { email?: string; password?: string }
      const targetEmail = (env.ADMIN_EMAIL || 'contact@diaspoboost.com').toLowerCase().trim()
      const targetPassword = env.ADMIN_PASSWORD || 'DiaspoBoost2026!'
      if (!email || !password || email.toLowerCase().trim() !== targetEmail || password !== targetPassword) {
        throw unauthorized('Identifiants administrateur invalides.')
      }
      res.json({
        success: true,
        token: env.ADMIN_API_KEY,
        email: targetEmail,
      })
    } catch (err) {
      next(err)
    }
  })

  router.use((req, _res, next) => {
    if (req.path === '/login') {
      next()
      return
    }
    const key = req.header('x-admin-key') || req.header('authorization')?.replace(/^Bearer\s+/i, '')
    if (!key || key !== env.ADMIN_API_KEY) {
      next(unauthorized())
      return
    }
    next()
  })

  router.get('/overview', async (_req, res, next) => {
    try {
      const [bookings, services, news, editions, bilans, contacts, subscribers, settings] = await Promise.all([
        store.listBookings(),
        store.listAllServices(),
        store.listAllNews(),
        store.listEditions(),
        store.listBilans(),
        store.listContacts(),
        store.listSubscribers(),
        store.getSettings(),
      ])
      res.json({
        data: {
          bookingsTotal: bookings.length,
          bookingsNew: bookings.filter((b) => b.status === 'new').length,
          servicesActive: services.filter((s) => s.isActive).length,
          servicesTotal: services.length,
          newsPublished: news.filter((n) => n.isPublished).length,
          newsTotal: news.length,
          editionsTotal: editions.length,
          bilansTotal: bilans.length,
          contactsTotal: contacts.length,
          subscribersTotal: subscribers.filter((s) => s.isActive).length,
          settingsUpdatedAt: settings.updatedAt,
        },
      })
    } catch (err) {
      next(err)
    }
  })

  // Media Upload & Listing (Images + PDFs)
  router.get('/media', (_req, res, next) => {
    try {
      res.json({ data: listAllMedia() })
    } catch (err) {
      next(err)
    }
  })

  router.post('/upload', uploadMiddleware.single('file'), (req, res, next) => {
    try {
      const file = req.file
      if (!file) throw badRequest('Aucun fichier reçu.')
      const ext = path.extname(file.filename).toLowerCase()
      const kind = ext === '.pdf' ? 'pdfs' : 'images'
      res.status(201).json({
        data: {
          url: `/uploads/${kind}/${file.filename}`,
          filename: file.filename,
          size: file.size,
          mimeType: file.mimetype,
          kind: kind === 'pdfs' ? 'pdf' : 'image',
        },
      })
    } catch (err) {
      next(err)
    }
  })

  router.delete('/media/:kind/:filename', (req, res, next) => {
    try {
      deleteUploadedMedia(req.params['kind'] ?? '', req.params['filename'] ?? '')
      res.json({ ok: true })
    } catch (err) {
      next(err)
    }
  })

  // Bookings CRUD
  router.get('/bookings', async (_req, res, next) => {
    try {
      const rows = await store.listBookings()
      res.json({
        data: rows.map((b) => ({
          ...b,
          email: b.email,
          maskedEmail: maskEmail(b.email),
        })),
      })
    } catch (err) {
      next(err)
    }
  })

  router.patch('/bookings/:id', async (req, res, next) => {
    try {
      const { status } = bookingStatusBodySchema.parse(req.body)
      const updated = await store.updateBookingStatus(req.params['id'] ?? '', status)
      res.json({ data: { ...updated, maskedEmail: maskEmail(updated.email) } })
    } catch (err) {
      next(err)
    }
  })

  router.delete('/bookings/:id', async (req, res, next) => {
    try {
      await store.deleteBooking(req.params['id'] ?? '')
      res.json({ ok: true })
    } catch (err) {
      next(err)
    }
  })

  // Services CMS CRUD
  router.get('/services', async (_req, res, next) => {
    try {
      const rows = await store.listAllServices()
      res.json({ data: rows })
    } catch (err) {
      next(err)
    }
  })

  router.post('/services', async (req, res, next) => {
    try {
      const body = serviceBodySchema.parse(req.body)
      const created = await store.createService(body)
      res.status(201).json({ data: created })
    } catch (err) {
      next(err)
    }
  })

  router.put('/services/:id', async (req, res, next) => {
    try {
      const body = serviceUpdateSchema.parse(req.body)
      const updated = await store.updateService(req.params['id'] ?? '', body)
      res.json({ data: updated })
    } catch (err) {
      next(err)
    }
  })

  router.delete('/services/:id', async (req, res, next) => {
    try {
      await store.deleteService(req.params['id'] ?? '')
      res.json({ ok: true })
    } catch (err) {
      next(err)
    }
  })

  // Editions / Sommets & Agenda CRUD
  router.get('/editions', async (_req, res, next) => {
    try {
      const rows = await store.listEditions()
      res.json({ data: rows })
    } catch (err) {
      next(err)
    }
  })

  router.post('/editions', async (req, res, next) => {
    try {
      const body = editionBodySchema.parse(req.body)
      const created = await store.createEdition(body)
      res.status(201).json({ data: created })
    } catch (err) {
      next(err)
    }
  })

  router.put('/editions/:id', async (req, res, next) => {
    try {
      const body = editionUpdateSchema.parse(req.body)
      const updated = await store.updateEdition(req.params['id'] ?? '', body)
      res.json({ data: updated })
    } catch (err) {
      next(err)
    }
  })

  router.delete('/editions/:id', async (req, res, next) => {
    try {
      await store.deleteEdition(req.params['id'] ?? '')
      res.json({ ok: true })
    } catch (err) {
      next(err)
    }
  })

  // Bilans & PDFs CRUD
  router.get('/bilans', async (_req, res, next) => {
    try {
      const rows = await store.listBilans()
      res.json({ data: rows })
    } catch (err) {
      next(err)
    }
  })

  router.post('/bilans', async (req, res, next) => {
    try {
      const body = bilanBodySchema.parse(req.body)
      const created = await store.createBilan(body)
      res.status(201).json({ data: created })
    } catch (err) {
      next(err)
    }
  })

  router.put('/bilans/:slug', async (req, res, next) => {
    try {
      const body = bilanUpdateSchema.parse(req.body)
      const updated = await store.updateBilan(req.params['slug'] ?? '', body)
      res.json({ data: updated })
    } catch (err) {
      next(err)
    }
  })

  router.delete('/bilans/:slug', async (req, res, next) => {
    try {
      await store.deleteBilan(req.params['slug'] ?? '')
      res.json({ ok: true })
    } catch (err) {
      next(err)
    }
  })

  // News CMS CRUD
  router.get('/news', async (_req, res, next) => {
    try {
      const rows = await store.listAllNews()
      res.json({ data: rows })
    } catch (err) {
      next(err)
    }
  })

  router.post('/news', async (req, res, next) => {
    try {
      const body = newsBodySchema.parse(req.body)
      const created = await store.createNews({
        ...body,
        publishedAt: body.publishedAt ?? (body.isPublished ? new Date().toISOString() : null),
      })
      res.status(201).json({ data: created })
    } catch (err) {
      next(err)
    }
  })

  router.put('/news/:id', async (req, res, next) => {
    try {
      const body = newsUpdateSchema.parse(req.body)
      const updated = await store.updateNews(req.params['id'] ?? '', body)
      res.json({ data: updated })
    } catch (err) {
      next(err)
    }
  })

  router.delete('/news/:id', async (req, res, next) => {
    try {
      await store.deleteNews(req.params['id'] ?? '')
      res.json({ ok: true })
    } catch (err) {
      next(err)
    }
  })

  // Contacts & Subscribers
  router.get('/contacts', async (_req, res, next) => {
    try {
      const rows = await store.listContacts()
      res.json({ data: rows })
    } catch (err) {
      next(err)
    }
  })

  router.delete('/contacts/:id', async (req, res, next) => {
    try {
      await store.deleteContact(req.params['id'] ?? '')
      res.json({ ok: true })
    } catch (err) {
      next(err)
    }
  })

  router.get('/subscribers', async (_req, res, next) => {
    try {
      const rows = await store.listSubscribers()
      res.json({ data: rows })
    } catch (err) {
      next(err)
    }
  })

  router.delete('/subscribers/:id', async (req, res, next) => {
    try {
      await store.deleteSubscriber(req.params['id'] ?? '')
      res.json({ ok: true })
    } catch (err) {
      next(err)
    }
  })

  // Site Settings CMS
  router.get('/settings', async (_req, res, next) => {
    try {
      const settings = await store.getSettings()
      res.json({ data: settings })
    } catch (err) {
      next(err)
    }
  })

  router.put('/settings', async (req, res, next) => {
    try {
      const body = siteSettingsUpdateSchema.parse(req.body)
      const updated = await store.updateSettings(body)
      res.json({ data: updated })
    } catch (err) {
      next(err)
    }
  })

  return router
}
