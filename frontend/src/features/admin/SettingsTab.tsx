import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { extractApiError, updateAdminSettings, type AdminSettingsRecord } from './adminApi'

export function SettingsTab({
  token,
  settings,
  onReload,
  onNotify,
}: {
  token: string
  settings: AdminSettingsRecord | null
  onReload: () => Promise<void>
  onNotify: (msg: string, type?: 'success' | 'error') => void
}) {
  const qc = useQueryClient()
  const [form, setForm] = useState({
    heroKickerFr: '',
    heroKickerEn: '',
    heroTitleFr: '',
    heroTitleEn: '',
    heroSubtitleFr: '',
    heroSubtitleEn: '',
    heroProofFr: '',
    heroProofEn: '',
    announcementBannerFr: '',
    announcementBannerEn: '',
    announcementHref: '',
  })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!settings) return
    setForm({
      heroKickerFr: settings.heroKickerFr || '',
      heroKickerEn: settings.heroKickerEn || '',
      heroTitleFr: settings.heroTitleFr || '',
      heroTitleEn: settings.heroTitleEn || '',
      heroSubtitleFr: settings.heroSubtitleFr || '',
      heroSubtitleEn: settings.heroSubtitleEn || '',
      heroProofFr: settings.heroProofFr || '',
      heroProofEn: settings.heroProofEn || '',
      announcementBannerFr: settings.announcementBannerFr || '',
      announcementBannerEn: settings.announcementBannerEn || '',
      announcementHref: settings.announcementHref || '',
    })
  }, [settings])

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await updateAdminSettings(token, form)
      await qc.invalidateQueries({ queryKey: ['site-settings'] })
      await onReload()
      onNotify('Paramètres de la vitrine enregistrés et publiés.')
    } catch (err) {
      onNotify(extractApiError(err, 'Erreur lors de la mise à jour.'), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handleReset() {
    if (!window.confirm('Réinitialiser tous les textes Hero vers les valeurs par défaut ?')) return
    setSaving(true)
    try {
      const empty = {
        heroKickerFr: '',
        heroKickerEn: '',
        heroTitleFr: '',
        heroTitleEn: '',
        heroSubtitleFr: '',
        heroSubtitleEn: '',
        heroProofFr: '',
        heroProofEn: '',
        announcementBannerFr: '',
        announcementBannerEn: '',
        announcementHref: '',
      }
      await updateAdminSettings(token, empty)
      setForm(empty)
      await qc.invalidateQueries({ queryKey: ['site-settings'] })
      await onReload()
      onNotify('Textes Hero restaurés par défaut.')
    } catch (err) {
      onNotify(extractApiError(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSave} className="rounded-xl border border-base-300 bg-white p-6 shadow-sm space-y-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-base-200 pb-4">
        <div>
          <h3 className="font-display text-lg font-bold text-navy">CMS Vitrine : Hero & Bannière d’annonce</h3>
          <p className="text-xs text-neutral/60">
            Laissez un champ vide pour conserver le texte officiel par défaut. Toute modification est visible en direct sur l’accueil.
          </p>
        </div>
        <button type="button" onClick={() => void handleReset()} className="btn btn-ghost btn-xs text-error">
          Réinitialiser par défaut
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="font-semibold text-navy">Sur-titre Hero (FR)</label>
          <input
            value={form.heroKickerFr}
            onChange={(e) => setForm({ ...form, heroKickerFr: e.target.value })}
            placeholder="Défaut : La diaspora africaine en action"
            className="input input-bordered input-sm mt-1 w-full"
          />
        </div>
        <div>
          <label className="font-semibold text-navy">Hero Kicker (EN)</label>
          <input
            value={form.heroKickerEn}
            onChange={(e) => setForm({ ...form, heroKickerEn: e.target.value })}
            placeholder="Default: The African diaspora in action"
            className="input input-bordered input-sm mt-1 w-full"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="font-semibold text-navy">Titre principal Hero (FR)</label>
          <input
            value={form.heroTitleFr}
            onChange={(e) => setForm({ ...form, heroTitleFr: e.target.value })}
            placeholder="Défaut : Bâtir l’Afrique depuis l’extérieur."
            className="input input-bordered input-sm mt-1 w-full"
          />
        </div>
        <div>
          <label className="font-semibold text-navy">Main Hero Title (EN)</label>
          <input
            value={form.heroTitleEn}
            onChange={(e) => setForm({ ...form, heroTitleEn: e.target.value })}
            placeholder="Default: Build Africa from the outside."
            className="input input-bordered input-sm mt-1 w-full"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="font-semibold text-navy">Sous-titre Hero (FR)</label>
          <textarea
            rows={3}
            value={form.heroSubtitleFr}
            onChange={(e) => setForm({ ...form, heroSubtitleFr: e.target.value })}
            placeholder="Défaut : DiaspoBoost réunit entrepreneurs, investisseurs..."
            className="textarea textarea-bordered textarea-sm mt-1 w-full"
          />
        </div>
        <div>
          <label className="font-semibold text-navy">Hero Subtitle (EN)</label>
          <textarea
            rows={3}
            value={form.heroSubtitleEn}
            onChange={(e) => setForm({ ...form, heroSubtitleEn: e.target.value })}
            placeholder="Default: DiaspoBoost brings together entrepreneurs..."
            className="textarea textarea-bordered textarea-sm mt-1 w-full"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="font-semibold text-navy">Badge preuve sociale (FR)</label>
          <input
            value={form.heroProofFr}
            onChange={(e) => setForm({ ...form, heroProofFr: e.target.value })}
            placeholder="Défaut : 5 éditions · Europe et Afrique..."
            className="input input-bordered input-sm mt-1 w-full"
          />
        </div>
        <div>
          <label className="font-semibold text-navy">Social proof pill (EN)</label>
          <input
            value={form.heroProofEn}
            onChange={(e) => setForm({ ...form, heroProofEn: e.target.value })}
            placeholder="Default: 5 editions · Europe and Africa..."
            className="input input-bordered input-sm mt-1 w-full"
          />
        </div>
      </div>

      <div className="rounded-xl border border-base-200 bg-base-200/40 p-4 space-y-3">
        <p className="font-bold text-navy">Bannière d’annonce en haut du Hero (optionnelle)</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="font-semibold text-navy">Message (FR)</label>
            <input
              value={form.announcementBannerFr}
              onChange={(e) => setForm({ ...form, announcementBannerFr: e.target.value })}
              placeholder="ex: Pré-inscriptions Dakar 2027 ouvertes"
              className="input input-bordered input-sm mt-1 w-full bg-white"
            />
          </div>
          <div>
            <label className="font-semibold text-navy">Message (EN)</label>
            <input
              value={form.announcementBannerEn}
              onChange={(e) => setForm({ ...form, announcementBannerEn: e.target.value })}
              placeholder="ex: Dakar 2027 pre-registration open"
              className="input input-bordered input-sm mt-1 w-full bg-white"
            />
          </div>
          <div>
            <label className="font-semibold text-navy">Lien cible (optionnel)</label>
            <input
              value={form.announcementHref}
              onChange={(e) => setForm({ ...form, announcementHref: e.target.value })}
              placeholder="/sommets#agenda"
              className="input input-bordered input-sm mt-1 w-full bg-white"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button type="submit" disabled={saving} className="btn btn-primary btn-sm rounded-full text-white px-6">
          {saving ? 'Enregistrement…' : 'Publier les réglages'}
        </button>
      </div>
    </form>
  )
}
