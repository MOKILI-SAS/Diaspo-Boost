import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  createAdminService,
  deleteAdminService,
  extractApiError,
  slugify,
  updateAdminService,
  type AdminServiceRecord,
  type MediaAssetItem,
} from './adminApi'
import { MediaField } from './MediaField'

type ServiceFormState = Omit<AdminServiceRecord, 'id' | 'createdAt' | 'updatedAt'>

const EMPTY_FORM: ServiceFormState = {
  slug: '',
  category: 'accompagnement',
  titleFr: '',
  titleEn: '',
  summaryFr: '',
  summaryEn: '',
  descriptionFr: '',
  descriptionEn: '',
  audienceFr: '',
  audienceEn: '',
  outcomesFr: '',
  outcomesEn: '',
  isActive: true,
  ctaLabelFr: 'JE ME LANCE',
  ctaLabelEn: 'GET STARTED',
  image: '',
}

export function ServicesTab({
  token,
  services,
  assets,
  onReload,
  onNotify,
}: {
  token: string
  services: AdminServiceRecord[]
  assets: MediaAssetItem[]
  onReload: () => Promise<void>
  onNotify: (msg: string, type?: 'success' | 'error') => void
}) {
  const qc = useQueryClient()
  const [editingId, setEditingId] = useState<string | 'new' | null>(null)
  const [form, setForm] = useState<ServiceFormState>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  function openNew() {
    setEditingId('new')
    setForm(EMPTY_FORM)
  }

  function openEdit(s: AdminServiceRecord) {
    setEditingId(s.id)
    setForm({
      slug: s.slug,
      category: s.category,
      titleFr: s.titleFr,
      titleEn: s.titleEn,
      summaryFr: s.summaryFr,
      summaryEn: s.summaryEn,
      descriptionFr: s.descriptionFr,
      descriptionEn: s.descriptionEn,
      audienceFr: s.audienceFr,
      audienceEn: s.audienceEn,
      outcomesFr: s.outcomesFr,
      outcomesEn: s.outcomesEn,
      isActive: s.isActive,
      ctaLabelFr: s.ctaLabelFr,
      ctaLabelEn: s.ctaLabelEn,
      image: s.image ?? '',
    })
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const payload: ServiceFormState = {
        ...form,
        slug: form.slug.trim() || slugify(form.titleFr),
      }
      if (editingId === 'new') {
        await createAdminService(token, payload)
        onNotify('Nouveau service créé et publié dans le CMS.')
      } else if (editingId) {
        await updateAdminService(token, editingId, payload)
        onNotify('Service mis à jour.')
      }
      setEditingId(null)
      await qc.invalidateQueries({ queryKey: ['services'] })
      await onReload()
    } catch (err) {
      onNotify(extractApiError(err, 'Erreur lors de l’enregistrement du service.'), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handleToggleActive(s: AdminServiceRecord) {
    try {
      await updateAdminService(token, s.id, { isActive: !s.isActive })
      await qc.invalidateQueries({ queryKey: ['services'] })
      await onReload()
      onNotify(s.isActive ? 'Service masqué du site public.' : 'Service activé sur le site public.')
    } catch (err) {
      onNotify(extractApiError(err), 'error')
    }
  }

  async function handleDelete(s: AdminServiceRecord) {
    if (!window.confirm(`Supprimer le service « ${s.titleFr} » ?`)) return
    try {
      await deleteAdminService(token, s.id)
      await qc.invalidateQueries({ queryKey: ['services'] })
      await onReload()
      onNotify('Service supprimé.')
    } catch (err) {
      onNotify(extractApiError(err), 'error')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-base-300 bg-white p-5 shadow-sm">
        <div>
          <h3 className="font-display text-lg font-bold text-navy">Catalogue des Services (CMS Bilingue FR / EN)</h3>
          <p className="text-xs text-neutral/60">
            Ajoutez, modifiez ou masquez les services affichés dans Le Hub et sur la page /services.
          </p>
        </div>
        <button type="button" onClick={openNew} className="btn btn-secondary btn-sm rounded-full text-white">
          + Nouveau service
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {services.map((s) => (
          <article key={s.id} className="flex flex-col justify-between rounded-xl border border-base-300 bg-white p-5 shadow-sm">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="badge badge-outline border-navy/30 text-[11px] uppercase">{s.category}</span>
                <span className={`badge badge-sm text-[11px] ${s.isActive ? 'badge-success text-white' : 'badge-ghost'}`}>
                  {s.isActive ? 'Actif' : 'Masqué'}
                </span>
              </div>
              <h4 className="font-display mt-3 text-lg font-bold text-navy">{s.titleFr}</h4>
              <p className="text-xs font-medium text-neutral/50">EN : {s.titleEn} · /{s.slug}</p>
              <p className="mt-2 text-xs leading-relaxed text-neutral/75 line-clamp-2">{s.summaryFr}</p>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-base-200 pt-3">
              <a
                href={`/services/${s.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-navy hover:underline"
              >
                Voir page ↗
              </a>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleToggleActive(s)}
                  className="btn btn-ghost btn-xs"
                >
                  {s.isActive ? 'Masquer' : 'Activer'}
                </button>
                <button type="button" onClick={() => openEdit(s)} className="btn btn-outline btn-xs">
                  Éditer
                </button>
                <button type="button" onClick={() => void handleDelete(s)} className="btn btn-ghost btn-xs text-error">
                  Suppr.
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      {editingId ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-base-200 pb-4">
              <h4 className="font-display text-xl font-bold text-navy">
                {editingId === 'new' ? 'Créer un service' : 'Modifier le service'}
              </h4>
              <button type="button" onClick={() => setEditingId(null)} className="btn btn-ghost btn-sm btn-circle">
                ✕
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="font-semibold text-navy">Slug URL *</label>
                  <input
                    required
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    placeholder="ex: audit-projet"
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">Catégorie *</label>
                  <input
                    required
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex cursor-pointer items-center gap-2 font-semibold text-navy">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                      className="toggle toggle-success toggle-sm"
                    />
                    Publié sur le site
                  </label>
                </div>
              </div>

              <MediaField
                token={token}
                kind="image"
                label="Image de couverture (optionnelle)"
                value={form.image ?? ''}
                onChange={(url) => setForm({ ...form, image: url })}
                assets={assets}
                onUploaded={onReload}
                onNotify={onNotify}
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-semibold text-navy">Titre (FR) *</label>
                  <input
                    required
                    value={form.titleFr}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        titleFr: e.target.value,
                        slug: editingId === 'new' && !form.slug ? slugify(e.target.value) : form.slug,
                      })
                    }
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">Title (EN) *</label>
                  <input
                    required
                    value={form.titleEn}
                    onChange={(e) => setForm({ ...form, titleEn: e.target.value })}
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-semibold text-navy">Résumé court (FR) *</label>
                  <textarea
                    required
                    rows={2}
                    maxLength={280}
                    value={form.summaryFr}
                    onChange={(e) => setForm({ ...form, summaryFr: e.target.value })}
                    className="textarea textarea-bordered textarea-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">Short summary (EN) *</label>
                  <textarea
                    required
                    rows={2}
                    maxLength={280}
                    value={form.summaryEn}
                    onChange={(e) => setForm({ ...form, summaryEn: e.target.value })}
                    className="textarea textarea-bordered textarea-sm mt-1 w-full"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-semibold text-navy">Description complète (FR) *</label>
                  <textarea
                    required
                    rows={5}
                    value={form.descriptionFr}
                    onChange={(e) => setForm({ ...form, descriptionFr: e.target.value })}
                    className="textarea textarea-bordered textarea-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">Full description (EN) *</label>
                  <textarea
                    required
                    rows={5}
                    value={form.descriptionEn}
                    onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })}
                    className="textarea textarea-bordered textarea-sm mt-1 w-full"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-semibold text-navy">Public cible (FR) *</label>
                  <input
                    required
                    value={form.audienceFr}
                    onChange={(e) => setForm({ ...form, audienceFr: e.target.value })}
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">Target audience (EN) *</label>
                  <input
                    required
                    value={form.audienceEn}
                    onChange={(e) => setForm({ ...form, audienceEn: e.target.value })}
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-semibold text-navy">Livrables / Résultats (FR) *</label>
                  <input
                    required
                    value={form.outcomesFr}
                    onChange={(e) => setForm({ ...form, outcomesFr: e.target.value })}
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">Outcomes (EN) *</label>
                  <input
                    required
                    value={form.outcomesEn}
                    onChange={(e) => setForm({ ...form, outcomesEn: e.target.value })}
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-semibold text-navy">Bouton CTA (FR) *</label>
                  <input
                    required
                    value={form.ctaLabelFr}
                    onChange={(e) => setForm({ ...form, ctaLabelFr: e.target.value })}
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">CTA Label (EN) *</label>
                  <input
                    required
                    value={form.ctaLabelEn}
                    onChange={(e) => setForm({ ...form, ctaLabelEn: e.target.value })}
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-base-200 pt-4">
                <button type="button" onClick={() => setEditingId(null)} className="btn btn-ghost btn-sm rounded-full">
                  Annuler
                </button>
                <button type="submit" disabled={saving} className="btn btn-primary btn-sm rounded-full text-white">
                  {saving ? 'Enregistrement…' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  )
}
