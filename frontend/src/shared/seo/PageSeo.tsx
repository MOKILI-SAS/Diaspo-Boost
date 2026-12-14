import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { EDITIONS } from '../../data/editions'
import { loc } from '../lib/locale'

const FALLBACK_SITE_URL = 'https://www.diaspoboost.com'

export function isDashDomain(): boolean {
  if (typeof window === 'undefined') return false
  return window.location.hostname.toLowerCase().startsWith('dash.')
}

export function isAdminHostAllowed(): boolean {
  if (typeof window === 'undefined') return false
  const host = window.location.hostname.toLowerCase()
  return host.startsWith('dash.') || host === '127.0.0.1' || host === 'localhost'
}

export function getSiteBaseUrl(): string {
  const envUrl = import.meta.env.VITE_SITE_URL?.trim()
  if (envUrl) return envUrl.replace(/\/$/, '')
  if (typeof window !== 'undefined') {
    const { hostname, origin } = window.location
    if (hostname !== '127.0.0.1' && hostname !== 'localhost' && !hostname.toLowerCase().startsWith('dash.')) {
      return origin.replace(/\/$/, '')
    }
  }
  return FALLBACK_SITE_URL
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function upsertLink(rel: string, href: string, extra?: Record<string, string>): void {
  const selector = extra?.hreflang
    ? `link[rel="${rel}"][hreflang="${extra.hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`
  let el = document.querySelector<HTMLLinkElement>(selector)
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', rel)
    if (extra) {
      Object.entries(extra).forEach(([k, v]) => el?.setAttribute(k, v))
    }
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

function setDynamicJsonLd(payload: Record<string, unknown> | null): void {
  const existing = document.querySelector<HTMLScriptElement>('script[data-seo-dynamic="true"]')
  if (!payload) {
    existing?.remove()
    return
  }
  const el = existing ?? document.createElement('script')
  el.type = 'application/ld+json'
  el.setAttribute('data-seo-dynamic', 'true')
  el.textContent = JSON.stringify(payload)
  if (!existing) document.head.appendChild(el)
}

export function useDetailSeo(opts: {
  title?: string
  description?: string
  ogType?: string
  jsonLd?: Record<string, unknown>
} | null) {
  useEffect(() => {
    if (!opts?.title) return
    document.title = opts.title
    upsertMeta('property', 'og:title', opts.title)
    upsertMeta('name', 'twitter:title', opts.title)
    if (opts.description) {
      upsertMeta('name', 'description', opts.description)
      upsertMeta('property', 'og:description', opts.description)
      upsertMeta('name', 'twitter:description', opts.description)
    }
    if (opts.ogType) {
      upsertMeta('property', 'og:type', opts.ogType)
    }
    if (opts.jsonLd) {
      setDynamicJsonLd(opts.jsonLd)
    }
  }, [opts?.title, opts?.description, opts?.ogType, opts?.jsonLd])
}

interface RouteMeta {
  title: string
  description: string
  noindex?: boolean
  ogType?: string
  jsonLd?: Record<string, unknown>
}

export function PageSeo() {
  const { t, i18n } = useTranslation()
  const { pathname } = useLocation()
  const lang = i18n.language.startsWith('en') ? 'en' : 'fr'

  useEffect(() => {
    document.documentElement.lang = lang
    const baseUrl = getSiteBaseUrl()
    const cleanPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '')
    const canonicalUrl = `${baseUrl}${cleanPath === '/' ? '/' : cleanPath}`

    const meta = resolveRouteMeta(cleanPath, lang, t, baseUrl)

    document.title = meta.title
    upsertMeta('name', 'description', meta.description)
    upsertMeta(
      'name',
      'robots',
      meta.noindex
        ? 'noindex, nofollow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    )

    upsertLink('canonical', canonicalUrl)
    upsertLink('alternate', canonicalUrl, { hreflang: 'fr' })
    upsertLink('alternate', canonicalUrl, { hreflang: 'en' })
    upsertLink('alternate', canonicalUrl, { hreflang: 'x-default' })

    upsertMeta('property', 'og:type', meta.ogType ?? 'website')
    upsertMeta('property', 'og:site_name', 'DiaspoBoost')
    upsertMeta('property', 'og:title', meta.title)
    upsertMeta('property', 'og:description', meta.description)
    upsertMeta('property', 'og:url', canonicalUrl)
    upsertMeta('property', 'og:image', `${baseUrl}/editions/casablanca-2026.jpg`)
    upsertMeta('property', 'og:locale', lang === 'en' ? 'en_US' : 'fr_FR')

    upsertMeta('name', 'twitter:card', 'summary_large_image')
    upsertMeta('name', 'twitter:site', '@Diaspoboost')
    upsertMeta('name', 'twitter:title', meta.title)
    upsertMeta('name', 'twitter:description', meta.description)
    upsertMeta('name', 'twitter:image', `${baseUrl}/editions/casablanca-2026.jpg`)

    setDynamicJsonLd(meta.jsonLd ?? null)
  }, [pathname, lang, t])

  return null
}

function buildUpcomingEventsGraph(baseUrl: string, lang: 'fr' | 'en') {
  const upcoming = EDITIONS.filter((e) => e.status === 'upcoming')
  const isoDates: Record<string, { start: string; end: string }> = {
    'kinshasa-2026': { start: '2026-10-22', end: '2026-10-23' },
    'anvers-2026-11': { start: '2026-11-04', end: '2026-11-04' },
    'dakar-2027': { start: '2027-04-14', end: '2027-04-17' },
  }
  return upcoming.map((ed) => ({
    '@type': 'Event',
    name: loc(ed.title, lang),
    description: loc(ed.text, lang),
    startDate: isoDates[ed.id]?.start ?? '2026-11-04',
    endDate: isoDates[ed.id]?.end ?? '2027-04-17',
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    image: `${baseUrl}${ed.image}`,
    location: {
      '@type': 'Place',
      name: loc(ed.place, lang),
    },
    organizer: {
      '@type': 'Organization',
      name: 'DiaspoBoost — Business Congo Consulting',
      url: baseUrl,
    },
  }))
}

function resolveRouteMeta(
  path: string,
  lang: 'fr' | 'en',
  t: (k: string, opts?: Record<string, unknown>) => unknown,
  baseUrl: string,
): RouteMeta {
  const brand = 'DiaspoBoost'
  const s = (k: string) => String(t(k))

  if (isDashDomain() || path === '/admin' || path.startsWith('/booking/confirmation') || path.startsWith('/rdv/confirmation')) {
    return {
      title: isDashDomain() || path === '/admin' ? `Dashboard CMS — ${brand}` : `Confirmation — ${brand}`,
      description: s('meta.description'),
      noindex: true,
    }
  }

  if (path === '/') {
    return {
      title: s('meta.title'),
      description: s('meta.description'),
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebSite',
            name: 'DiaspoBoost',
            url: baseUrl,
            inLanguage: ['fr', 'en'],
          },
          ...buildUpcomingEventsGraph(baseUrl, lang),
        ],
      },
    }
  }

  if (path === '/faq') {
    const items = t('faq.items', { returnObjects: true }) as Array<{ q: string; a: string }>
    return {
      title: `${s('faq.title')} — ${brand}`,
      description:
        lang === 'en'
          ? 'Frequently asked questions about DiaspoBoost summits, investment accompaniment, governance and membership.'
          : 'Questions fréquentes sur les sommets DiaspoBoost, l’accompagnement à l’investissement, la gouvernance et l’adhésion.',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: Array.isArray(items)
          ? items.map((item) => ({
              '@type': 'Question',
              name: item.q,
              acceptedAnswer: { '@type': 'Answer', text: item.a },
            }))
          : [],
      },
    }
  }

  if (path === '/sommets') {
    return {
      title: `${s('sommets.title')} — ${brand}`,
      description: s('sommets.lead'),
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        itemListElement: buildUpcomingEventsGraph(baseUrl, lang).map((ev, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          item: ev,
        })),
      },
    }
  }

  const routeMap: Record<string, { title: string; description: string }> = {
    '/services': { title: `${s('services.title')} — ${brand}`, description: s('services.lead') },
    '/investir': { title: `${s('investir.title')} — ${brand}`, description: s('investir.lead') },
    '/participer': { title: `${s('participer.title')} — ${brand}`, description: s('meta.description') },
    '/bilans': { title: `${s('bilans.title')} — ${brand}`, description: s('bilans.lead') },
    '/membres': { title: `${s('membres.title')} — ${brand}`, description: s('membres.lead') },
    '/presse': { title: `${s('presse.title')} — ${brand}`, description: s('presse.lead') },
    '/equipe-contact': { title: `${s('equipe.title')} — ${brand}`, description: s('equipe.lead') },
    '/rdv': { title: `${s('rdv.title')} — ${brand}`, description: s('rdv.lead') },
    '/lancer': {
      title: lang === 'en' ? `Start your process — ${brand}` : `Je me lance — ${brand}`,
      description: s('meta.description'),
    },
    '/mentions-legales': { title: `${s('legal.title')} — ${brand}`, description: s('meta.description') },
    '/confidentialite': { title: `${s('privacy.title')} — ${brand}`, description: s('meta.description') },
  }

  const matched = routeMap[path]
  if (matched) {
    return {
      title: matched.title,
      description: matched.description,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: brand, item: baseUrl },
          { '@type': 'ListItem', position: 2, name: matched.title, item: `${baseUrl}${path}` },
        ],
      },
    }
  }

  return {
    title: s('meta.title'),
    description: s('meta.description'),
    ogType: path.startsWith('/actualites/') ? 'article' : 'website',
  }
}
