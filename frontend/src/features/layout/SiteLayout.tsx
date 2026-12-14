import { Outlet, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { Footer } from './Footer'
import { Header } from './Header'
import { WhatsAppFloat } from './WhatsAppFloat'
import { LancerOverlayModal } from '../booking/LancerOverlayModal'
import { isDashDomain, PageSeo } from '../../shared/seo/PageSeo'

export function SiteLayout() {
  const location = useLocation()
  const dashOnly = isDashDomain()

  useEffect(() => {
    if (location.hash) {
      const id = location.hash.slice(1)
      requestAnimationFrame(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
      return
    }
    window.scrollTo(0, 0)
  }, [location.pathname, location.hash])

  if (dashOnly) {
    return (
      <div className="flex min-h-screen flex-col bg-base-100" data-theme="diaspoboost">
        <PageSeo />
        <header className="sticky top-0 z-40 border-b border-base-300 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <img src="/brand/logo-diaspoboost.png" alt="DiaspoBoost" className="h-9 w-auto" />
              <span className="badge badge-secondary badge-sm font-semibold text-white">CMS Dashboard</span>
            </div>
            <a
              href="https://www.diaspoboost.com"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline btn-sm rounded-full text-xs"
            >
              Site public www.diaspoboost.com ↗
            </a>
          </div>
        </header>
        <main className="flex-1">
          <Outlet />
        </main>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-base-100" data-theme="diaspoboost">
      <PageSeo />
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <WhatsAppFloat />
      <LancerOverlayModal />
    </div>
  )
}
