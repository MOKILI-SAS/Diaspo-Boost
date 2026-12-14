import { Router } from 'express'
import type { DataStore } from '../../infra/storeTypes.js'

export function settingsRouter(store: DataStore): Router {
  const router = Router()

  router.get('/', async (_req, res, next) => {
    try {
      const settings = await store.getSettings()
      res.json({ data: settings })
    } catch (err) {
      next(err)
    }
  })

  return router
}
