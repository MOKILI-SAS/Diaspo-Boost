import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  createAdminEdition,
  deleteAdminEdition,
  extractApiError,
  slugify,
  updateAdminEdition,
  type AdminEditionRecord,
  type MediaAssetItem,
} from './adminApi'
import { MediaField } from './MediaField'

type EditionFormState = {
  id: string
  status: 'past' | 'upcoming'
  dateFr: string
  dateEn: string
  titleFr: string
  titleEn: string
  placeFr: string
  placeEn: string
  textFr: string
  textEn: string
  tagsText: string
  pricesFr: string
  pricesEn: string
  bilanSlug: string
  waLabel: string
  image: string
  imagePosition: string
  sortOrder: number
}

function emptyEdition(nextOrder: number): EditionFormState {
  return {
    id: '',
    status: 'upcoming',
    dateFr: '',
    dateEn: '',
    titleFr: '',
    titleEn: '',
    placeFr: '',
    placeEn: '',
    textFr: '',
    textEn: '',
    tagsText: '',
    pricesFr: '',
    pricesEn: '',
    bilanSlug: '',
    waLabel: '',
    image: '',
    imagePosition: 'center top',
    sortOrder: nextOrder,
  }
}

export function EditionsTab({
  token,
  editions,
  assets,
  onReload,
  onNotify,
}: {
  token: string
  editions: AdminEditionRecord[]
  assets: MediaAssetItem[]
  onReload: () => Promise<void>
  onNotify: (msg: string, type?: 'success' | 'error') => void
}) {
  const qc = useQueryClient()
  const [editingId, setEditingId] = useState<string | 'new' | null>(null)
  const [form, setForm] = useState<EditionFormState>(() => emptyEdition(editions.length + 1))
  const [saving, setSaving] = useState(false)

  function openNew() {
    setEditingId('new')
    setForm(emptyEdition(editions.length + 1))
  }

  function openEdit(e: AdminEditionRecord) {
    setEditingId(e.id)
    setForm({
      id: e.id,
      status: e.status,
      dateFr: e.date.fr,
      dateEn: e.date.en,
      titleFr: e.title.fr,
      titleEn: e.title.en,
      placeFr: e.place.fr,
      placeEn: e.place.en,
      textFr: e.text.fr,
      textEn: e.text.en,
      tagsText: (e.tags ?? []).map((t) => `${t.fr}|${t.en}`).join(', '),
      pricesFr: e.prices?.fr ?? '',
      pricesEn: e.prices?.en ?? '',
      bilanSlug: e.bilanSlug ?? '',
      waLabel: e.waLabel ?? '',
      image: e.image ?? '',
      imagePosition: e.imagePosition ?? 'center top',
      sortOrder: e.sortOrder ?? 1,
    })
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const parsedTags = form.tagsText
        .split(',')
        .map((chunk) => chunk.trim())
        .filter(Boolean)
        .map((chunk) => {
          const [fr, en] = chunk.split('|').map((s) => s.trim())
          return { fr: fr || '', en: en || fr || '' }
        })

      const payload = {
        id: form.id.trim() || slugify(`${form.titleFr}-${form.dateFr}`),
        status: form.status,
        date: { fr: form.dateFr, en: form.dateEn },
        title: { fr: form.titleFr, en: form.titleEn },
        place: { fr: form.placeFr, en: form.placeEn },
        text: { fr: form.textFr, en: form.textEn },
        tags: parsedTags.length > 0 ? parsedTags : undefined,
        prices: form.pricesFr.trim() || form.pricesEn.trim() ? { fr: form.pricesFr, en: form.pricesEn } : undefined,
        bilanSlug: form.bilanSlug.trim() || undefined,
        waLabel: form.waLabel.trim() || undefined,
        image: form.image.trim(),
        imagePosition: form.imagePosition.trim() || undefined,
        sortOrder: Number(form.sortOrder) || 1,
      }

      if (editingId === 'new') {
        await createAdminEdition(token, payload)
        onNotify('Nouvel événement / sommet ajouté au site.')
      } else if (editingId) {
        const { id: _id, ...updateFields } = payload
        await updateAdminEdition(token, editingId, updateFields)
        onNotify('Événement / sommet mis à jour.')
      }
      setEditingId(null)
      await qc.invalidateQueries({ queryKey: ['editions'] })
      await onReload()
    } catch (err) {
      onNotify(extractApiError(err, 'Erreur lors de la sauvegarde de l’édition.'), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(item: AdminEditionRecord) {
    if (!window.confirm(`Supprimer l'événement « ${item.title.fr} » ?`)) return
    try {
      await deleteAdminEdition(token, item.id)
      await qc.invalidateQueries({ queryKey: ['editions'] })
      await onReload()
      onNotify('Événement supprimé.')
    } catch (err) {
      onNotify(extractApiError(err), 'error')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-base-300 bg-white p-5 shadow-sm">
        <div>
          <h3 className="font-display text-lg font-bold text-navy">Sommets, Agenda & Visuels (FR / EN)</h3>
          <p className="text-xs text-neutral/60">
            Ajoutez, modifiez ou supprimez les affiches, photos, dates et descriptions des sommets passés et de l’agenda à venir.
          </p>
        </div>
        <button type="button" onClick={openNew} className="btn btn-secondary btn-sm rounded-full text-white">
          + Ajouter un sommet / événement
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {editions.map((ed) => (
          <article key={ed.id} className="flex flex-col overflow-hidden rounded-xl border border-base-300 bg-white shadow-sm">
            <div className="relative h-36 w-full bg-navy">
              <img
                src={ed.image || '/editions/agenda-diaspoboost.svg'}
                alt={ed.title.fr}
                className="h-full w-full object-cover"
                style={ed.imagePosition ? { objectPosition: ed.imagePosition } : undefined}
              />
              <span
                className={`badge badge-sm absolute top-2 left-2 text-[10px] font-bold ${
                  ed.status === 'upcoming' ? 'badge-secondary text-white' : 'bg-white text-navy'
                }`}
              >
                {ed.status === 'upcoming' ? 'Agenda à venir' : 'Édition passée'}
              </span>
            </div>
            <div className="flex flex-1 flex-col p-4 text-xs">
              <p className="font-bold uppercase text-magenta">{ed.date.fr}</p>
              <h4 className="font-display mt-1 text-base font-bold text-navy line-clamp-2">{ed.title.fr}</h4>
              <p className="mt-1 text-neutral/60">{ed.place.fr}</p>
              <p className="mt-2 flex-1 text-neutral/75 line-clamp-3">{ed.text.fr}</p>
              <div className="mt-4 flex items-center justify-between border-t border-base-200 pt-3">
                <span className="font-mono text-[10px] text-neutral/50">#{ed.sortOrder ?? '-'} · {ed.id}</span>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => openEdit(ed)} className="btn btn-outline btn-xs">
                    Modifier
                  </button>
                  <button type="button" onClick={() => void handleDelete(ed)} className="btn btn-ghost btn-xs text-error">
                    Suppr.
                  </button>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>

      {editingId ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-base-200 pb-4">
              <h4 className="font-display text-xl font-bold text-navy">
                {editingId === 'new' ? 'Ajouter un sommet / événement' : 'Modifier l’événement'}
              </h4>
              <button type="button" onClick={() => setEditingId(null)} className="btn btn-ghost btn-sm btn-circle">
                ✕
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="font-semibold text-navy">Identifiant (slug) *</label>
                  <input
                    required
                    disabled={editingId !== 'new'}
                    value={form.id}
                    onChange={(e) => setForm({ ...form, id: e.target.value })}
                    placeholder="ex: dakar-2027"
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">Section *</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as 'past' | 'upcoming' })}
                    className="select select-bordered select-sm mt-1 w-full"
                  >
                    <option value="upcoming">Agenda à venir</option>
                    <option value="past">Édition passée</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-navy">Ordre d’affichage</label>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={form.sortOrder}
                    onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
              </div>

              <MediaField
                token={token}
                kind="image"
                label="Affiche ou photo de l’événement (téléverser, choisir ou retirer)"
                value={form.image}
                onChange={(url) => setForm({ ...form, image: url })}
                assets={assets}
                onUploaded={onReload}
                onNotify={onNotify}
              />

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="font-semibold text-navy">Cadrage photo</label>
                  <select
                    value={form.imagePosition}
                    onChange={(e) => setForm({ ...form, imagePosition: e.target.value })}
                    className="select select-bordered select-sm mt-1 w-full"
                  >
                    <option value="center top">Haut centré</option>
                    <option value="center center">Centré</option>
                    <option value="center bottom">Bas centré</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-navy">Slug bilan lié (optionnel)</label>
                  <input
                    value={form.bilanSlug}
                    onChange={(e) => setForm({ ...form, bilanSlug: e.target.value })}
                    placeholder="ex: casablanca-2026"
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">Libellé WhatsApp (optionnel)</label>
                  <input
                    value={form.waLabel}
                    onChange={(e) => setForm({ ...form, waLabel: e.target.value })}
                    placeholder="ex: Pré-inscription Dakar 2027"
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-semibold text-navy">Date (FR) *</label>
                  <input
                    required
                    value={form.dateFr}
                    onChange={(e) => setForm({ ...form, dateFr: e.target.value })}
                    placeholder="14–17 avril 2027"
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">Date (EN) *</label>
                  <input
                    required
                    value={form.dateEn}
                    onChange={(e) => setForm({ ...form, dateEn: e.target.value })}
                    placeholder="14–17 April 2027"
                    className="input input-bordered input-sm mt-1 w-full"
                  />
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
                        id: editingId === 'new' && !form.id ? slugify(e.target.value) : form.id,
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
                  <label className="font-semibold text-navy">Lieu (FR) *</label>
                  <input
                    required
                    value={form.placeFr}
                    onChange={(e) => setForm({ ...form, placeFr: e.target.value })}
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">Location (EN) *</label>
                  <input
                    required
                    value={form.placeEn}
                    onChange={(e) => setForm({ ...form, placeEn: e.target.value })}
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-semibold text-navy">Description (FR) *</label>
                  <textarea
                    required
                    rows={3}
                    value={form.textFr}
                    onChange={(e) => setForm({ ...form, textFr: e.target.value })}
                    className="textarea textarea-bordered textarea-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">Description (EN) *</label>
                  <textarea
                    required
                    rows={3}
                    value={form.textEn}
                    onChange={(e) => setForm({ ...form, textEn: e.target.value })}
                    className="textarea textarea-bordered textarea-sm mt-1 w-full"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-semibold text-navy">Tarifs / note (FR, optionnel)</label>
                  <input
                    value={form.pricesFr}
                    onChange={(e) => setForm({ ...form, pricesFr: e.target.value })}
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">Pricing note (EN, optional)</label>
                  <input
                    value={form.pricesEn}
                    onChange={(e) => setForm({ ...form, pricesEn: e.target.value })}
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-navy">Tags (séparés par virgules, format FR|EN optionnel)</label>
                <input
                  value={form.tagsText}
                  onChange={(e) => setForm({ ...form, tagsText: e.target.value })}
                  placeholder="ex: Dakar|Dakar, 4 jours|4 days"
                  className="input input-bordered input-sm mt-1 w-full"
                />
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
