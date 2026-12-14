import { Router } from 'express'
import { notFound } from '../../infra/errors.js'
import type { DataStore } from '../../infra/storeTypes.js'

export function bilansRouter(store: DataStore): Router {
  const router = Router()

  router.get('/', async (_req, res, next) => {
    try {
      const rows = await store.listBilans()
      res.json({ data: rows })
    } catch (err) {
      next(err)
    }
  })

  router.get('/:slug', async (req, res, next) => {
    try {
      const slug = req.params['slug'] ?? ''
      const row = await store.getBilanBySlug(slug)
      if (!row) throw notFound('Bilan introuvable')
      res.json({ data: row })
    } catch (err) {
      next(err)
    }
  })

  return router
}
