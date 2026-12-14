import { formatDate } from '../../shared/lib/format'
import {
  deleteAdminContact,
  deleteAdminSubscriber,
  downloadCsv,
  extractApiError,
  type AdminContactRecord,
  type AdminSubscriberRecord,
} from './adminApi'

export function InboxSubscribersTab({
  token,
  contacts,
  subscribers,
  onReload,
  onNotify,
}: {
  token: string
  contacts: AdminContactRecord[]
  subscribers: AdminSubscriberRecord[]
  onReload: () => Promise<void>
  onNotify: (msg: string, type?: 'success' | 'error') => void
}) {
  async function handleDeleteContact(c: AdminContactRecord) {
    if (!window.confirm(`Supprimer le message de ${c.fullName} ?`)) return
    try {
      await deleteAdminContact(token, c.id)
      await onReload()
      onNotify('Message supprimé.')
    } catch (err) {
      onNotify(extractApiError(err), 'error')
    }
  }

  async function handleDeleteSubscriber(s: AdminSubscriberRecord) {
    if (!window.confirm(`Retirer l’abonné ${s.email} ?`)) return
    try {
      await deleteAdminSubscriber(token, s.id)
      await onReload()
      onNotify('Abonné retiré.')
    } catch (err) {
      onNotify(extractApiError(err), 'error')
    }
  }

  function exportSubscribers() {
    downloadCsv(
      `diaspoboost-newsletter-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Email', 'Source', 'Actif', 'Date consentement'],
      subscribers.map((s) => [s.email, s.source, s.isActive ? 'oui' : 'non', s.consentAt]),
    )
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-xl border border-base-300 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-base-200 p-5">
          <h3 className="font-display text-lg font-bold text-navy">Messages de Contact ({contacts.length})</h3>
          <p className="text-xs text-neutral/60">Messages envoyés depuis /equipe-contact.</p>
        </div>
        {contacts.length === 0 ? (
          <div className="p-10 text-center text-xs text-neutral/60">Aucun message reçu pour le moment.</div>
        ) : (
          <div className="divide-y divide-base-200">
            {contacts.map((c) => (
              <div key={c.id} className="p-4 text-xs space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-navy text-sm">{c.subject}</p>
                    <p className="text-neutral/60">
                      {c.fullName} ·{' '}
                      <a href={`mailto:${c.email}`} className="text-magenta underline">
                        {c.email}
                      </a>
                    </p>
                  </div>
                  <span className="text-[11px] text-neutral/50 whitespace-nowrap">{formatDate(c.createdAt, 'fr')}</span>
                </div>
                <p className="rounded-lg bg-base-200/60 p-3 text-neutral/80 whitespace-pre-wrap">{c.message}</p>
                <div className="flex justify-end gap-2">
                  <a
                    href={`mailto:${c.email}?subject=${encodeURIComponent(`Re: ${c.subject}`)}`}
                    className="btn btn-outline btn-xs"
                  >
                    Répondre
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleDeleteContact(c)}
                    className="btn btn-ghost btn-xs text-error"
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-base-300 bg-white shadow-sm overflow-hidden h-fit">
        <div className="flex items-center justify-between border-b border-base-200 p-5">
          <div>
            <h3 className="font-display text-lg font-bold text-navy">Abonnés Newsletter ({subscribers.length})</h3>
            <p className="text-xs text-neutral/60">Inscriptions vérifiées avec consentement.</p>
          </div>
          <button
            type="button"
            onClick={exportSubscribers}
            disabled={subscribers.length === 0}
            className="btn btn-outline btn-xs rounded-full"
          >
            Export CSV ↓
          </button>
        </div>
        {subscribers.length === 0 ? (
          <div className="p-10 text-center text-xs text-neutral/60">Aucun abonné enregistré pour le moment.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table w-full text-xs">
              <thead>
                <tr className="bg-base-200/50 text-navy uppercase text-[11px]">
                  <th>Email</th>
                  <th>Source</th>
                  <th>Date</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {subscribers.map((s) => (
                  <tr key={s.id} className="border-b border-base-200">
                    <td className="font-medium text-navy">{s.email}</td>
                    <td>{s.source}</td>
                    <td className="text-neutral/60">{formatDate(s.consentAt, 'fr')}</td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => void handleDeleteSubscriber(s)}
                        className="btn btn-ghost btn-xs text-error"
                      >
                        Retirer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
