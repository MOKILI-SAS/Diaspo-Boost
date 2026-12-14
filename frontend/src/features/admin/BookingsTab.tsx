import { useState } from 'react'
import { formatDate } from '../../shared/lib/format'
import {
  downloadCsv,
  extractApiError,
  patchBookingStatus,
  removeBooking,
  type BookingItem,
  type BookingStatus,
} from './adminApi'

const STATUS_OPTIONS: Array<{ value: BookingStatus; label: string; badge: string }> = [
  { value: 'new', label: 'Nouveau', badge: 'badge-secondary' },
  { value: 'in_review', label: 'En étude', badge: 'badge-warning' },
  { value: 'contacted', label: 'Contacté', badge: 'badge-info' },
  { value: 'closed', label: 'Clôturé', badge: 'badge-ghost' },
]

export function BookingsTab({
  token,
  bookings,
  onReload,
  onNotify,
}: {
  token: string
  bookings: BookingItem[]
  onReload: () => Promise<void>
  onNotify: (msg: string, type?: 'success' | 'error') => void
}) {
  const [searchTerm, setSearchTerm] = useState('')
  const [filterProfile, setFilterProfile] = useState<string>('all')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [selected, setSelected] = useState<BookingItem | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const filtered = bookings.filter((b) => {
    const q = searchTerm.toLowerCase()
    const matchesQuery =
      b.reference.toLowerCase().includes(q) ||
      b.fullName.toLowerCase().includes(q) ||
      b.email.toLowerCase().includes(q) ||
      b.serviceSlug.toLowerCase().includes(q) ||
      (b.phone && b.phone.toLowerCase().includes(q)) ||
      (b.country && b.country.toLowerCase().includes(q)) ||
      (b.sector && b.sector.toLowerCase().includes(q)) ||
      (b.message && b.message.toLowerCase().includes(q))

    const matchesProfile = filterProfile === 'all' || b.profile === filterProfile
    const matchesStatus = filterStatus === 'all' || b.status === filterStatus
    return matchesQuery && matchesProfile && matchesStatus
  })

  async function handleStatusChange(id: string, status: BookingStatus) {
    setBusyId(id)
    try {
      await patchBookingStatus(token, id, status)
      await onReload()
      onNotify('Statut du dossier mis à jour.')
    } catch (err) {
      onNotify(extractApiError(err, 'Impossible de mettre à jour le statut.'), 'error')
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete(item: BookingItem) {
    if (!window.confirm(`Supprimer le dossier ${item.reference} (${item.fullName}) ?`)) return
    setBusyId(item.id)
    try {
      await removeBooking(token, item.id)
      if (selected?.id === item.id) setSelected(null)
      await onReload()
      onNotify('Dossier supprimé.')
    } catch (err) {
      onNotify(extractApiError(err, 'Impossible de supprimer ce dossier.'), 'error')
    } finally {
      setBusyId(null)
    }
  }

  function handleExportCsv() {
    downloadCsv(
      `diaspoboost-dossiers-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Référence', 'Nom', 'Email', 'Téléphone', 'Pays', 'Profil', 'Secteur', 'Service', 'Statut', 'Date', 'Message'],
      filtered.map((b) => [
        b.reference,
        b.fullName,
        b.email,
        b.phone ?? '',
        b.country,
        b.profile,
        b.sector ?? '',
        b.serviceTitleFr || b.serviceSlug,
        b.status,
        b.createdAt,
        b.message,
      ]),
    )
  }

  return (
    <div className="rounded-xl border border-base-300 bg-white shadow-sm overflow-hidden">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-base-200 p-5">
        <div>
          <h3 className="font-display text-lg font-bold text-navy">Candidatures & Demandes</h3>
          <p className="text-xs text-neutral/60">
            {filtered.length} résultat(s) sur {bookings.length} au total
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterProfile}
            onChange={(e) => setFilterProfile(e.target.value)}
            className="select select-bordered select-sm text-xs"
            aria-label="Filtrer par profil"
          >
            <option value="all">Tous les profils</option>
            <option value="diaspora">Diaspora</option>
            <option value="porteur_projet">Porteurs de projet</option>
            <option value="institution">Institutions</option>
            <option value="partenaire">Partenaires</option>
            <option value="media">Médias</option>
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="select select-bordered select-sm text-xs"
            aria-label="Filtrer par statut"
          >
            <option value="all">Tous les statuts</option>
            {STATUS_OPTIONS.map((st) => (
              <option key={st.value} value={st.value}>
                {st.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Rechercher nom, email, réf, pays..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input input-bordered input-sm text-xs w-full sm:w-56"
          />
          <button type="button" onClick={handleExportCsv} className="btn btn-outline btn-sm rounded-full text-xs">
            Export CSV ↓
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-12 text-center text-sm text-neutral/60">
          Aucun dossier correspondant à vos critères de recherche.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="table w-full text-xs">
            <thead>
              <tr className="bg-base-200/50 text-navy uppercase text-[11px]">
                <th>Référence</th>
                <th>Candidat / Demandeur</th>
                <th>Volet / Service</th>
                <th>Profil & Secteur</th>
                <th>Message</th>
                <th>Date</th>
                <th>Statut</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b) => (
                <tr key={b.id} className="hover:bg-base-100 border-b border-base-200">
                  <td className="font-mono font-bold text-navy whitespace-nowrap">{b.reference}</td>
                  <td>
                    <div className="font-bold text-navy text-sm">{b.fullName}</div>
                    <div className="text-xs text-neutral/70">
                      <a href={`mailto:${b.email}`} className="text-magenta hover:underline">
                        {b.email}
                      </a>
                    </div>
                    {b.phone ? (
                      <div className="text-[11px] text-neutral/60">
                        <a href={`tel:${b.phone}`} className="hover:underline">
                          {b.phone}
                        </a>
                      </div>
                    ) : null}
                    <div className="text-[11px] text-neutral/50 font-medium">Pays : {b.country}</div>
                  </td>
                  <td>
                    <span className="badge badge-outline border-navy text-navy text-[11px]">
                      {b.serviceTitleFr || b.serviceSlug}
                    </span>
                  </td>
                  <td>
                    <div className="font-semibold text-magenta">{b.profile}</div>
                    <div className="text-neutral/70">{b.sector || 'Général'}</div>
                  </td>
                  <td className="max-w-xs">
                    <p className="line-clamp-2 text-neutral/80" title={b.message}>
                      {b.message}
                    </p>
                  </td>
                  <td className="text-neutral/60 whitespace-nowrap">{formatDate(b.createdAt, 'fr')}</td>
                  <td>
                    <select
                      value={b.status}
                      disabled={busyId === b.id}
                      onChange={(e) => void handleStatusChange(b.id, e.target.value as BookingStatus)}
                      className="select select-bordered select-xs text-[11px] font-semibold"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st.value} value={st.value}>
                          {st.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="text-right whitespace-nowrap space-x-1">
                    <button
                      type="button"
                      onClick={() => setSelected(b)}
                      className="btn btn-ghost btn-xs text-navy"
                    >
                      Détails
                    </button>
                    <button
                      type="button"
                      disabled={busyId === b.id}
                      onClick={() => void handleDelete(b)}
                      className="btn btn-ghost btn-xs text-error"
                    >
                      Suppr.
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-base-200 pb-4">
              <div>
                <p className="font-mono text-xs font-bold text-magenta">{selected.reference}</p>
                <h4 className="font-display text-xl font-bold text-navy">{selected.fullName}</h4>
                <p className="text-xs text-neutral/60">
                  {selected.country} · {selected.profile} · {selected.sector || 'Secteur non précisé'}
                </p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="btn btn-ghost btn-sm btn-circle">
                ✕
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex flex-wrap gap-4 text-xs">
                <span>
                  <strong>Email :</strong>{' '}
                  <a href={`mailto:${selected.email}`} className="text-magenta underline">
                    {selected.email}
                  </a>
                </span>
                {selected.phone ? (
                  <span>
                    <strong>Tél :</strong> {selected.phone}
                  </span>
                ) : null}
                <span>
                  <strong>Service :</strong> {selected.serviceTitleFr || selected.serviceSlug}
                </span>
              </div>
              <div className="rounded-xl bg-base-200 p-4 text-xs leading-relaxed text-navy whitespace-pre-wrap">
                {selected.message}
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <a
                href={`mailto:${selected.email}?subject=${encodeURIComponent(`Votre démarche DiaspoBoost (${selected.reference})`)}`}
                className="btn btn-primary btn-sm rounded-full text-white"
              >
                Répondre par email
              </a>
              <button type="button" onClick={() => setSelected(null)} className="btn btn-ghost btn-sm rounded-full">
                Fermer
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
