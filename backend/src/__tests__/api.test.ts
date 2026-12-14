import { mkdirSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import request from 'supertest'
import { afterEach, describe, expect, it } from 'vitest'
import { createApp } from '../app.js'
import { JsonStore } from '../infra/jsonStore.js'
import { consoleMailer } from '../infra/mailer.js'
import type { Env } from '../infra/env.js'

const env: Env = {
  NODE_ENV: 'test',
  PORT: 4080,
  DB_DRIVER: 'file',
  FRONTEND_ORIGIN: 'http://127.0.0.1:5280',
  ADMIN_API_KEY: 'test-admin-key-ok',
  ADMIN_EMAIL: 'contact@diaspoboost.com',
  ADMIN_PASSWORD: 'DiaspoBoost2026!',
  GOOGLE_FORM_URL: 'https://docs.google.com/forms/d/e/1FAIpQLSfh6xV-google-form-contact-diaspoboost/viewform',
  SMTP_FROM: 'DiaspoBoost <contact@diaspoboost.com>',
}

function testApp(runtimeDir: string) {
  mkdirSync(runtimeDir, { recursive: true })
  const store = new JsonStore(path.join(runtimeDir, 'runtime.json'))
  store.init()
  return createApp(store, consoleMailer, env)
}

describe('API smoke & CMS', () => {
  const tmp = path.join(os.tmpdir(), `db-boost-${Date.now()}`)

  afterEach(() => {
    rmSync(tmp, { recursive: true, force: true })
  })

  it('health returns ok', async () => {
    const app = testApp(tmp)
    const res = await request(app).get('/api/v1/health')
    expect(res.status).toBe(200)
    expect(res.body.status).toBe('ok')
    expect(res.body.db).toBe(true)

    const strippedRes = await request(app).get('/v1/health')
    expect(strippedRes.status).toBe(200)
    expect(strippedRes.body.status).toBe('ok')
  })

  it('rejects invalid booking', async () => {
    const res = await request(testApp(tmp)).post('/api/v1/bookings').send({
      serviceSlug: 'accompagnement-investissement',
      fullName: 'A',
      email: 'not-an-email',
      country: 'FR',
      profile: 'diaspora',
      message: 'too short',
      consent: true,
    })
    expect(res.status).toBe(400)
    expect(res.body.code).toBe('VALIDATION_ERROR')
  })

  it('creates a booking and hides unpublished news', async () => {
    const app = testApp(tmp)
    const created = await request(app)
      .post('/api/v1/bookings')
      .send({
        serviceSlug: 'accompagnement-investissement',
        fullName: 'Marie Nkosi',
        email: `marie.nkosi.${Date.now()}@example.com`,
        country: 'France',
        profile: 'diaspora',
        message: 'Je souhaite investir dans l’agro-industrie au Kongo-Central et j’ai besoin d’un cadrage.',
        consent: true,
      })
    expect(created.status).toBe(201)
    expect(created.body.reference).toMatch(/^DB-\d{8}-[A-F0-9]{4}$/)

    const news = await request(app).get('/api/v1/news')
    expect(news.status).toBe(200)
    const slugs = (news.body.data as Array<{ slug: string; type: string }>).map((n) => n.slug)
    expect(slugs).not.toContain('brouillon-alerte-interne')
    expect(slugs).toContain('interet-dakar-2027')
  })

  it('newsletter requires consent', async () => {
    const res = await request(testApp(tmp)).post('/api/v1/newsletter').send({
      email: 'hello@example.com',
    })
    expect(res.status).toBe(400)
  })

  it('admin login succeeds with valid email and password', async () => {
    const app = testApp(tmp)
    const res = await request(app).post('/api/v1/admin/login').send({
      email: 'contact@diaspoboost.com',
      password: 'DiaspoBoost2026!',
    })
    expect(res.status).toBe(200)
    expect(res.body.success).toBe(true)
    expect(res.body.token).toBe('test-admin-key-ok')

    const badLogin = await request(app).post('/api/v1/admin/login').send({
      email: 'contact@diaspoboost.com',
      password: 'wrong-password',
    })
    expect(badLogin.status).toBe(401)
  })

  it('CMS CRUD manages services, news, bookings status and settings', async () => {
    const app = testApp(tmp)
    const headers = { 'x-admin-key': 'test-admin-key-ok' }

    const svcRes = await request(app).post('/api/v1/admin/services').set(headers).send({
      slug: 'audit-test-cms',
      category: 'conseil',
      titleFr: 'Audit Test CMS',
      titleEn: 'CMS Test Audit',
      summaryFr: 'Résumé test du service CMS.',
      summaryEn: 'CMS service test summary.',
      descriptionFr: 'Description détaillée du service créé via le CMS.',
      descriptionEn: 'Detailed description of the service created via CMS.',
      audienceFr: 'Diaspora et porteurs de projets',
      audienceEn: 'Diaspora and project holders',
      outcomesFr: 'Cadrage complet sous 48h',
      outcomesEn: 'Full scoping within 48h',
      isActive: true,
      ctaLabelFr: 'Démarrer',
      ctaLabelEn: 'Start now',
    })
    expect(svcRes.status).toBe(201)
    const svcId = svcRes.body.data.id as string

    const publicServices = await request(app).get('/api/v1/services')
    expect((publicServices.body.data as Array<{ slug: string }>).some((s) => s.slug === 'audit-test-cms')).toBe(true)

    const newsRes = await request(app).post('/api/v1/admin/news').set(headers).send({
      slug: 'communique-cms-test',
      type: 'communique',
      titleFr: 'Communiqué CMS',
      titleEn: 'CMS Release',
      excerptFr: 'Extrait officiel du communiqué créé dans le CMS.',
      excerptEn: 'Official excerpt of the release created in CMS.',
      bodyFr: 'Contenu complet du communiqué créé depuis le tableau de bord CMS.',
      bodyEn: 'Full body of the release created from the CMS dashboard.',
      isPublished: true,
    })
    expect(newsRes.status).toBe(201)
    const newsId = newsRes.body.data.id as string

    const settingsRes = await request(app).put('/api/v1/admin/settings').set(headers).send({
      heroTitleFr: 'Titre Hero via CMS',
    })
    expect(settingsRes.status).toBe(200)
    expect(settingsRes.body.data.heroTitleFr).toBe('Titre Hero via CMS')

    const overviewRes = await request(app).get('/api/v1/admin/overview').set(headers)
    expect(overviewRes.status).toBe(200)
    expect(overviewRes.body.data.servicesTotal).toBeGreaterThanOrEqual(7)
    expect(overviewRes.body.data.editionsTotal).toBeGreaterThanOrEqual(9)
    expect(overviewRes.body.data.bilansTotal).toBeGreaterThanOrEqual(3)

    // Editions CRUD
    const edRes = await request(app).post('/api/v1/admin/editions').set(headers).send({
      id: 'abidjan-2027-test',
      status: 'upcoming',
      date: { fr: '10 juin 2027', en: '10 June 2027' },
      title: { fr: 'Test Abidjan', en: 'Abidjan Test' },
      place: { fr: 'Abidjan', en: 'Abidjan' },
      text: { fr: 'Description test Abidjan.', en: 'Abidjan test description.' },
      image: '/editions/dakar-2027.jpg',
    })
    expect(edRes.status).toBe(201)
    const publicEds = await request(app).get('/api/v1/editions')
    expect((publicEds.body.data as Array<{ id: string }>).some((e) => e.id === 'abidjan-2027-test')).toBe(true)
    expect((await request(app).delete('/api/v1/admin/editions/abidjan-2027-test').set(headers)).status).toBe(200)

    // Bilans CRUD + Media Upload/Delete
    const upPdf = await request(app)
      .post('/api/v1/admin/upload?kind=pdf')
      .set(headers)
      .attach('file', Buffer.from('%PDF-1.4 test'), 'test-bilan.pdf')
    expect(upPdf.status).toBe(201)
    const uploadedPdfUrl = upPdf.body.data.url as string
    const uploadedPdfName = upPdf.body.data.filename as string
    expect(uploadedPdfUrl).toMatch(/^\/uploads\/pdfs\/test-bilan-.*\.pdf$/)

    const bilRes = await request(app).post('/api/v1/admin/bilans').set(headers).send({
      slug: 'bilan-test-cms',
      file: uploadedPdfUrl,
      pages: 12,
      kicker: { fr: 'Test', en: 'Test' },
      title: { fr: 'Bilan Test', en: 'Test Report' },
      subtitle: { fr: 'Sous-titre test', en: 'Test subtitle' },
      meta: { fr: '12 pages', en: '12 pages' },
      extractLead: { fr: 'Extrait test du bilan PDF.', en: 'Test PDF report extract.' },
      sections: [],
    })
    expect(bilRes.status).toBe(201)
    expect((await request(app).get('/api/v1/bilans/bilan-test-cms')).status).toBe(200)
    expect((await request(app).delete('/api/v1/admin/bilans/bilan-test-cms').set(headers)).status).toBe(200)
    expect((await request(app).delete(`/api/v1/admin/media/pdfs/${uploadedPdfName}`).set(headers)).status).toBe(200)

    const delNews = await request(app).delete(`/api/v1/admin/news/${newsId}`).set(headers)
    expect(delNews.status).toBe(200)

    const delSvc = await request(app).delete(`/api/v1/admin/services/${svcId}`).set(headers)
    expect(delSvc.status).toBe(200)
  })
})
