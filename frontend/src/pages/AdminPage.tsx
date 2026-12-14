import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { Container, PageHero, Section } from '../shared/ui/Section'
import { isDashDomain } from '../shared/seo/PageSeo'
import {
  extractApiError,
  fetchAdminBilans,
  fetchAdminBookings,
  fetchAdminContacts,
  fetchAdminEditions,
  fetchAdminNews,
  fetchAdminServices,
  fetchAdminSettings,
  fetchAdminSubscribers,
  fetchMediaAssets,
  fetchOverview,
  loginAdmin,
  type AdminBilanRecord,
  type AdminContactRecord,
  type AdminEditionRecord,
  type AdminNewsRecord,
  type AdminOverview,
  type AdminServiceRecord,
  type AdminSettingsRecord,
  type AdminSubscriberRecord,
  type BookingItem,
  type MediaAssetItem,
} from '../features/admin/adminApi'
import { BookingsTab } from '../features/admin/BookingsTab'
import { EditionsTab } from '../features/admin/EditionsTab'
import { BilansTab } from '../features/admin/BilansTab'
import { ServicesTab } from '../features/admin/ServicesTab'
import { NewsTab } from '../features/admin/NewsTab'
import { MediaTab } from '../features/admin/MediaTab'
import { InboxSubscribersTab } from '../features/admin/InboxSubscribersTab'
import { SettingsTab } from '../features/admin/SettingsTab'

type CmsTab = 'bookings' | 'editions' | 'bilans' | 'services' | 'news' | 'media' | 'inbox' | 'settings'

const DEFAULT_ADMIN_EMAIL = 'contact@diaspoboost.com'
const DEFAULT_DEV_KEY = 'change-me-admin-key-dev'

export function AdminPage() {
  const [email, setEmail] = useState(DEFAULT_ADMIN_EMAIL)
  const [password, setPassword] = useState('')
  const [token, setToken] = useState<string>(() => sessionStorage.getItem('diaspo_admin_token') || '')
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(
    () => sessionStorage.getItem('diaspo_admin_auth') === 'true',
  )
  const [authError, setAuthError] = useState<string | null>(null)
  const [loginLoading, setLoginLoading] = useState(false)

  const [activeTab, setActiveTab] = useState<CmsTab>('bookings')
  const [loading, setLoading] = useState(false)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null)

  const [overview, setOverview] = useState<AdminOverview | null>(null)
  const [bookings, setBookings] = useState<BookingItem[]>([])
  const [editions, setEditions] = useState<AdminEditionRecord[]>([])
  const [bilans, setBilans] = useState<AdminBilanRecord[]>([])
  const [services, setServices] = useState<AdminServiceRecord[]>([])
  const [news, setNews] = useState<AdminNewsRecord[]>([])
  const [mediaAssets, setMediaAssets] = useState<MediaAssetItem[]>([])
  const [contacts, setContacts] = useState<AdminContactRecord[]>([])
  const [subscribers, setSubscribers] = useState<AdminSubscriberRecord[]>([])
  const [settings, setSettings] = useState<AdminSettingsRecord | null>(null)

  const publicSiteHref = isDashDomain() ? 'https://www.diaspoboost.com' : '/'

  const notify = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type })
    window.setTimeout(() => setToast(null), 4000)
  }, [])

  const loadDashboardData = useCallback(async (tokenToUse: string) => {
    setLoading(true)
    setFetchError(null)
    try {
      const [ov, bk, ed, bl, sv, nw, md, ct, sb, st] = await Promise.all([
        fetchOverview(tokenToUse),
        fetchAdminBookings(tokenToUse),
        fetchAdminEditions(tokenToUse),
        fetchAdminBilans(tokenToUse),
        fetchAdminServices(tokenToUse),
        fetchAdminNews(tokenToUse),
        fetchMediaAssets(tokenToUse),
        fetchAdminContacts(tokenToUse),
        fetchAdminSubscribers(tokenToUse),
        fetchAdminSettings(tokenToUse),
      ])
      setOverview(ov)
      setBookings(bk)
      setEditions(ed)
      setBilans(bl)
      setServices(sv)
      setNews(nw)
      setMediaAssets(md)
      setContacts(ct)
      setSubscribers(sb)
      setSettings(st)
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        setAuthError('Session expirée ou clé administrateur invalide. Veuillez vous reconnecter.')
        setIsAuthenticated(false)
        sessionStorage.removeItem('diaspo_admin_auth')
        return
      }
      const localSubmissions = JSON.parse(sessionStorage.getItem('diaspo_local_bookings') || '[]') as BookingItem[]
      if (localSubmissions.length > 0) setBookings(localSubmissions)
      setFetchError(
        'API backend CMS inaccessible pour le moment. Vérifiez que le serveur Express (port 4080) est démarré.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setAuthError(null)
    setLoginLoading(true)
    const normalizedEmail = email.trim().toLowerCase()

    try {
      const res = await loginAdmin(normalizedEmail, password)
      if (res.success) {
        const receivedToken = res.token || DEFAULT_DEV_KEY
        setToken(receivedToken)
        setIsAuthenticated(true)
        sessionStorage.setItem('diaspo_admin_token', receivedToken)
        sessionStorage.setItem('diaspo_admin_auth', 'true')
        sessionStorage.setItem('diaspo_admin_email', normalizedEmail)
        await loadDashboardData(receivedToken)
      }
    } catch (err: unknown) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        setAuthError('Identifiants invalides. Vérifiez votre mot de passe pour contact@diaspoboost.com.')
      } else {
        setAuthError(extractApiError(err, 'Échec de connexion au serveur CMS (vérifiez que l’API est active).'))
      }
    } finally {
      setLoginLoading(false)
    }
  }

  function handleLogout() {
    setIsAuthenticated(false)
    setToken('')
    sessionStorage.removeItem('diaspo_admin_token')
    sessionStorage.removeItem('diaspo_admin_auth')
    sessionStorage.removeItem('diaspo_admin_email')
    setBookings([])
    setEditions([])
    setBilans([])
    setServices([])
    setNews([])
    setMediaAssets([])
    setContacts([])
    setSubscribers([])
    setOverview(null)
  }

  useEffect(() => {
    if (isAuthenticated && token) {
      void loadDashboardData(token)
    }
  }, [isAuthenticated, token, loadDashboardData])

  const tabs: Array<{ id: CmsTab; label: string; count?: number }> = [
    { id: 'bookings', label: 'Dossiers', count: bookings.length },
    { id: 'editions', label: 'Sommets & Agenda', count: editions.length },
    { id: 'bilans', label: 'Bilans & PDF', count: bilans.length },
    { id: 'services', label: 'Services', count: services.length },
    { id: 'news', label: 'Actualités', count: news.length },
    { id: 'media', label: 'Médiathèque', count: mediaAssets.length },
    { id: 'inbox', label: 'Contacts & Newsletter', count: contacts.length + subscribers.length },
    { id: 'settings', label: 'Vitrine & Hero' },
  ]

  return (
    <>
      <PageHero
        kicker="Administration & CMS"
        title="Dashboard CMS DiaspoBoost"
        lead="Pilotage complet des sommets, images, descriptions, bilans PDF, services, actualités et candidatures."
      />
      <Section className="bg-base-200">
        <Container>
          {!isAuthenticated ? (
            <div className="mx-auto max-w-md rounded-2xl border border-base-300 bg-white p-8 shadow-xl">
              <div className="text-center">
                <span className="badge badge-secondary badge-sm uppercase tracking-wider font-semibold text-white">
                  Accès Réservé CMS
                </span>
                <h2 className="font-display mt-2 text-2xl font-bold text-navy">Connexion Administrateur</h2>
                <p className="mt-1 text-xs text-neutral/70">
                  Gestion des images, descriptions, bilans PDF et candidatures DiaspoBoost.
                </p>
              </div>

              {authError ? (
                <div className="alert alert-error mt-4 text-xs" role="alert">
                  {authError}
                </div>
              ) : null}

              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <div>
                  <label className="text-xs font-semibold text-navy" htmlFor="admin-email">
                    Email Administrateur
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="input input-bordered w-full mt-1 text-sm font-medium text-navy"
                    placeholder="contact@diaspoboost.com"
                  />
                  <span className="text-[11px] text-neutral/50">Compte officiel : contact@diaspoboost.com</span>
                </div>

                <div>
                  <label className="text-xs font-semibold text-navy" htmlFor="admin-password">
                    Mot de passe
                  </label>
                  <input
                    id="admin-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="input input-bordered w-full mt-1 text-sm"
                    placeholder="Entrez votre mot de passe"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loginLoading}
                  className="btn btn-primary w-full rounded-full text-white mt-2"
                >
                  {loginLoading ? 'Connexion en cours…' : 'Accéder au Dashboard CMS'}
                </button>
              </form>

              <div className="mt-6 border-t border-base-200 pt-4 text-center">
                <p className="text-[11px] text-neutral/50">
                  Support technique : administration système MOKILI.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {toast ? (
                <div className="toast toast-top toast-end z-50" role="status">
                  <div className={`alert text-xs text-white shadow-lg ${toast.type === 'error' ? 'alert-error' : 'alert-success'}`}>
                    <span>{toast.msg}</span>
                  </div>
                </div>
              ) : null}

              {/* Top Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-base-300 bg-white p-5 shadow-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-success" />
                    <p className="text-xs font-semibold text-neutral/60">Session CMS active</p>
                  </div>
                  <h2 className="font-display text-xl font-bold text-navy mt-0.5">
                    {sessionStorage.getItem('diaspo_admin_email') || DEFAULT_ADMIN_EMAIL}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={publicSiteHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-outline btn-sm rounded-full text-xs"
                  >
                    Voir le site public ↗
                  </a>
                  <button
                    type="button"
                    onClick={() => void loadDashboardData(token)}
                    disabled={loading}
                    className="btn btn-outline btn-sm rounded-full text-xs"
                  >
                    {loading ? 'Synchronisation…' : 'Actualiser ↻'}
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="btn btn-ghost btn-sm rounded-full text-xs text-error hover:bg-error/10"
                  >
                    Déconnexion
                  </button>
                </div>
              </div>

              {/* KPIs */}
              <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
                <div className="rounded-xl border border-base-300 bg-white p-4 shadow-sm">
                  <p className="text-[11px] uppercase text-neutral/50 font-semibold">Candidatures</p>
                  <p className="font-display mt-1 text-3xl font-black text-navy">
                    {overview?.bookingsTotal ?? bookings.length}
                  </p>
                  <p className="mt-1 text-[11px] text-magenta font-semibold">
                    {overview?.bookingsNew ?? bookings.filter((b) => b.status === 'new').length} nouveau(x)
                  </p>
                </div>
                <div className="rounded-xl border border-base-300 bg-white p-4 shadow-sm">
                  <p className="text-[11px] uppercase text-neutral/50 font-semibold">Sommets & Agenda</p>
                  <p className="font-display mt-1 text-3xl font-black text-navy">
                    {overview?.editionsTotal ?? editions.length}
                  </p>
                  <p className="mt-1 text-[11px] text-neutral/60">éditions gérées</p>
                </div>
                <div className="rounded-xl border border-base-300 bg-white p-4 shadow-sm">
                  <p className="text-[11px] uppercase text-neutral/50 font-semibold">Bilans & PDF</p>
                  <p className="font-display mt-1 text-3xl font-black text-navy">
                    {overview?.bilansTotal ?? bilans.length}
                  </p>
                  <p className="mt-1 text-[11px] text-neutral/60">documents publiés</p>
                </div>
                <div className="rounded-xl border border-base-300 bg-white p-4 shadow-sm">
                  <p className="text-[11px] uppercase text-neutral/50 font-semibold">Services CMS</p>
                  <p className="font-display mt-1 text-3xl font-black text-navy">
                    {overview?.servicesActive ?? services.filter((s) => s.isActive).length}
                    <span className="text-sm font-medium text-neutral/40"> / {overview?.servicesTotal ?? services.length}</span>
                  </p>
                  <p className="mt-1 text-[11px] text-neutral/60">actifs</p>
                </div>
                <div className="rounded-xl border border-base-300 bg-white p-4 shadow-sm">
                  <p className="text-[11px] uppercase text-neutral/50 font-semibold">Actualités</p>
                  <p className="font-display mt-1 text-3xl font-black text-navy">
                    {overview?.newsPublished ?? news.filter((n) => n.isPublished).length}
                    <span className="text-sm font-medium text-neutral/40"> / {overview?.newsTotal ?? news.length}</span>
                  </p>
                  <p className="mt-1 text-[11px] text-neutral/60">publiées</p>
                </div>
                <div className="rounded-xl border border-base-300 bg-white p-4 shadow-sm">
                  <p className="text-[11px] uppercase text-neutral/50 font-semibold">Médiathèque</p>
                  <p className="font-display mt-1 text-3xl font-black text-magenta">{mediaAssets.length}</p>
                  <p className="mt-1 text-[11px] text-neutral/60">images & PDFs</p>
                </div>
              </div>

              {fetchError ? <div className="alert alert-warning text-xs">{fetchError}</div> : null}

              {/* Navigation Tabs */}
              <div className="flex flex-wrap gap-2 rounded-xl border border-base-300 bg-white p-2 shadow-sm" role="tablist">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`btn btn-sm rounded-lg text-xs ${
                      activeTab === tab.id ? 'btn-primary text-white' : 'btn-ghost text-navy'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {typeof tab.count === 'number' ? (
                      <span
                        className={`badge badge-xs ${
                          activeTab === tab.id ? 'bg-white/20 text-white border-none' : 'badge-ghost'
                        }`}
                      >
                        {tab.count}
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>

              {activeTab === 'bookings' ? (
                <BookingsTab
                  token={token}
                  bookings={bookings}
                  onReload={() => loadDashboardData(token)}
                  onNotify={notify}
                />
              ) : null}

              {activeTab === 'editions' ? (
                <EditionsTab
                  token={token}
                  editions={editions}
                  assets={mediaAssets}
                  onReload={() => loadDashboardData(token)}
                  onNotify={notify}
                />
              ) : null}

              {activeTab === 'bilans' ? (
                <BilansTab
                  token={token}
                  bilans={bilans}
                  assets={mediaAssets}
                  onReload={() => loadDashboardData(token)}
                  onNotify={notify}
                />
              ) : null}

              {activeTab === 'services' ? (
                <ServicesTab
                  token={token}
                  services={services}
                  assets={mediaAssets}
                  onReload={() => loadDashboardData(token)}
                  onNotify={notify}
                />
              ) : null}

              {activeTab === 'news' ? (
                <NewsTab
                  token={token}
                  news={news}
                  onReload={() => loadDashboardData(token)}
                  onNotify={notify}
                />
              ) : null}

              {activeTab === 'media' ? (
                <MediaTab
                  token={token}
                  assets={mediaAssets}
                  onReload={() => loadDashboardData(token)}
                  onNotify={notify}
                />
              ) : null}

              {activeTab === 'inbox' ? (
                <InboxSubscribersTab
                  token={token}
                  contacts={contacts}
                  subscribers={subscribers}
                  onReload={() => loadDashboardData(token)}
                  onNotify={notify}
                />
              ) : null}

              {activeTab === 'settings' ? (
                <SettingsTab
                  token={token}
                  settings={settings}
                  onReload={() => loadDashboardData(token)}
                  onNotify={notify}
                />
              ) : null}
            </div>
          )}
        </Container>
      </Section>
    </>
  )
}
