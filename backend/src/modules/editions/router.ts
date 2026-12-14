import { Router } from 'express'
import type { DataStore } from '../../infra/storeTypes.js'

export function editionsRouter(store: DataStore): Router {
  const router = Router()

  router.get('/', async (req, res, next) => {
    try {
      const status = req.query['status']
      const rows = await store.listEditions()
      const filtered = status === 'past' || status === 'upcoming' ? rows.filter((e) => e.status === status) : rows
      res.json({ data: filtered })
    } catch (err) {
      next(err)
    }
  })

  return router
}
