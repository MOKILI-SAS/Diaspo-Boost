import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { formatDate } from '../../shared/lib/format'
import {
  createAdminNews,
  deleteAdminNews,
  extractApiError,
  slugify,
  updateAdminNews,
  type AdminNewsRecord,
} from './adminApi'

type NewsFormState = {
  slug: string
  type: 'communique' | 'alerte'
  titleFr: string
  titleEn: string
  excerptFr: string
  excerptEn: string
  bodyFr: string
  bodyEn: string
  isPublished: boolean
}

const EMPTY_NEWS: NewsFormState = {
  slug: '',
  type: 'communique',
  titleFr: '',
  titleEn: '',
  excerptFr: '',
  excerptEn: '',
  bodyFr: '',
  bodyEn: '',
  isPublished: true,
}

export function NewsTab({
  token,
  news,
  onReload,
  onNotify,
}: {
  token: string
  news: AdminNewsRecord[]
  onReload: () => Promise<void>
  onNotify: (msg: string, type?: 'success' | 'error') => void
}) {
  const qc = useQueryClient()
  const [editingId, setEditingId] = useState<string | 'new' | null>(null)
  const [form, setForm] = useState<NewsFormState>(EMPTY_NEWS)
  const [saving, setSaving] = useState(false)

  function openNew() {
    setEditingId('new')
    setForm(EMPTY_NEWS)
  }

  function openEdit(item: AdminNewsRecord) {
    setEditingId(item.id)
    setForm({
      slug: item.slug,
      type: item.type,
      titleFr: item.titleFr,
      titleEn: item.titleEn,
      excerptFr: item.excerptFr,
      excerptEn: item.excerptEn,
      bodyFr: item.bodyFr,
      bodyEn: item.bodyEn,
      isPublished: item.isPublished,
    })
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const slug = form.slug.trim() || slugify(form.titleFr)
      if (editingId === 'new') {
        await createAdminNews(token, {
          ...form,
          slug,
          publishedAt: form.isPublished ? new Date().toISOString() : null,
        })
        onNotify('Actualité créée dans le CMS.')
      } else if (editingId) {
        await updateAdminNews(token, editingId, { ...form, slug })
        onNotify('Actualité mise à jour.')
      }
      setEditingId(null)
      await qc.invalidateQueries({ queryKey: ['news'] })
      await onReload()
    } catch (err) {
      onNotify(extractApiError(err, 'Erreur lors de la sauvegarde.'), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handleTogglePublish(item: AdminNewsRecord) {
    try {
      await updateAdminNews(token, item.id, { isPublished: !item.isPublished })
      await qc.invalidateQueries({ queryKey: ['news'] })
      await onReload()
      onNotify(item.isPublished ? 'Passé en brouillon.' : 'Publié sur le site.')
    } catch (err) {
      onNotify(extractApiError(err), 'error')
    }
  }

  async function handleDelete(item: AdminNewsRecord) {
    if (!window.confirm(`Supprimer l'article « ${item.titleFr} » ?`)) return
    try {
      await deleteAdminNews(token, item.id)
      await qc.invalidateQueries({ queryKey: ['news'] })
      await onReload()
      onNotify('Actualité supprimée.')
    } catch (err) {
      onNotify(extractApiError(err), 'error')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-base-300 bg-white p-5 shadow-sm">
        <div>
          <h3 className="font-display text-lg font-bold text-navy">Actualités, Communiqués & Alertes</h3>
          <p className="text-xs text-neutral/60">
            Rédigez vos communiqués en FR/EN, gérez les brouillons et publiez directement sur /actualites/:slug.
          </p>
        </div>
        <button type="button" onClick={openNew} className="btn btn-secondary btn-sm rounded-full text-white">
          + Nouvel article
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {news.map((item) => (
          <article key={item.id} className="flex flex-col justify-between rounded-xl border border-base-300 bg-white p-5 shadow-sm">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className={`badge badge-sm uppercase text-[10px] ${item.type === 'alerte' ? 'badge-secondary text-white' : 'badge-outline'}`}>
                  {item.type}
                </span>
                <span className={`badge badge-sm text-[11px] ${item.isPublished ? 'badge-success text-white' : 'badge-warning'}`}>
                  {item.isPublished ? 'Publié' : 'Brouillon'}
                </span>
              </div>
              <h4 className="font-display mt-3 text-base font-bold text-navy">{item.titleFr}</h4>
              <p className="mt-1 text-xs text-neutral/50">
                /{item.slug} · {item.publishedAt ? formatDate(item.publishedAt, 'fr') : 'Non publié'}
              </p>
              <p className="mt-2 text-xs text-neutral/75 line-clamp-2">{item.excerptFr}</p>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-base-200 pt-3">
              {item.isPublished ? (
                <a
                  href={`/actualites/${item.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-navy hover:underline"
                >
                  Lire en ligne ↗
                </a>
              ) : (
                <span className="text-[11px] text-neutral/50">Masqué du public</span>
              )}
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => void handleTogglePublish(item)} className="btn btn-ghost btn-xs">
                  {item.isPublished ? 'Dépublier' : 'Publier'}
                </button>
                <button type="button" onClick={() => openEdit(item)} className="btn btn-outline btn-xs">
                  Éditer
                </button>
                <button type="button" onClick={() => void handleDelete(item)} className="btn btn-ghost btn-xs text-error">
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
                {editingId === 'new' ? 'Nouvelle actualité' : 'Modifier l’actualité'}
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
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">Type *</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value as 'communique' | 'alerte' })}
                    className="select select-bordered select-sm mt-1 w-full"
                  >
                    <option value="communique">Communiqué</option>
                    <option value="alerte">Alerte</option>
                  </select>
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex cursor-pointer items-center gap-2 font-semibold text-navy">
                    <input
                      type="checkbox"
                      checked={form.isPublished}
                      onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                      className="toggle toggle-success toggle-sm"
                    />
                    Publier maintenant
                  </label>
                </div>
              </div>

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
                  <label className="font-semibold text-navy">Extrait (FR) *</label>
                  <textarea
                    required
                    rows={2}
                    maxLength={280}
                    value={form.excerptFr}
                    onChange={(e) => setForm({ ...form, excerptFr: e.target.value })}
                    className="textarea textarea-bordered textarea-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">Excerpt (EN) *</label>
                  <textarea
                    required
                    rows={2}
                    maxLength={280}
                    value={form.excerptEn}
                    onChange={(e) => setForm({ ...form, excerptEn: e.target.value })}
                    className="textarea textarea-bordered textarea-sm mt-1 w-full"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-semibold text-navy">Contenu complet (FR) *</label>
                  <textarea
                    required
                    rows={6}
                    value={form.bodyFr}
                    onChange={(e) => setForm({ ...form, bodyFr: e.target.value })}
                    className="textarea textarea-bordered textarea-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">Full body (EN) *</label>
                  <textarea
                    required
                    rows={6}
                    value={form.bodyEn}
                    onChange={(e) => setForm({ ...form, bodyEn: e.target.value })}
                    className="textarea textarea-bordered textarea-sm mt-1 w-full"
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
