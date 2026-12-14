import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  createAdminBilan,
  deleteAdminBilan,
  extractApiError,
  slugify,
  updateAdminBilan,
  type AdminBilanRecord,
  type AdminBilanSection,
  type MediaAssetItem,
} from './adminApi'
import { MediaField } from './MediaField'

type BilanFormState = {
  slug: string
  file: string
  image: string
  pages: number
  heavy: boolean
  sortOrder: number
  kickerFr: string
  kickerEn: string
  titleFr: string
  titleEn: string
  subtitleFr: string
  subtitleEn: string
  metaFr: string
  metaEn: string
  extractLeadFr: string
  extractLeadEn: string
  sections: AdminBilanSection[]
}

function emptyBilan(nextOrder: number): BilanFormState {
  return {
    slug: '',
    file: '',
    image: '',
    pages: 0,
    heavy: false,
    sortOrder: nextOrder,
    kickerFr: 'Document officiel',
    kickerEn: 'Official document',
    titleFr: '',
    titleEn: '',
    subtitleFr: '',
    subtitleEn: '',
    metaFr: 'PDF officiel',
    metaEn: 'Official PDF',
    extractLeadFr: '',
    extractLeadEn: '',
    sections: [
      {
        heading: { fr: 'Présentation générale', en: 'General overview' },
        paragraphs: [{ fr: '', en: '' }],
      },
    ],
  }
}

export function BilansTab({
  token,
  bilans,
  assets,
  onReload,
  onNotify,
}: {
  token: string
  bilans: AdminBilanRecord[]
  assets: MediaAssetItem[]
  onReload: () => Promise<void>
  onNotify: (msg: string, type?: 'success' | 'error') => void
}) {
  const qc = useQueryClient()
  const [editingSlug, setEditingSlug] = useState<string | 'new' | null>(null)
  const [form, setForm] = useState<BilanFormState>(() => emptyBilan(bilans.length + 1))
  const [saving, setSaving] = useState(false)

  function openNew() {
    setEditingSlug('new')
    setForm(emptyBilan(bilans.length + 1))
  }

  function openEdit(b: AdminBilanRecord) {
    setEditingSlug(b.slug)
    setForm({
      slug: b.slug,
      file: b.file,
      image: b.image ?? '',
      pages: b.pages,
      heavy: Boolean(b.heavy),
      sortOrder: b.sortOrder ?? 1,
      kickerFr: b.kicker.fr,
      kickerEn: b.kicker.en,
      titleFr: b.title.fr,
      titleEn: b.title.en,
      subtitleFr: b.subtitle.fr,
      subtitleEn: b.subtitle.en,
      metaFr: b.meta.fr,
      metaEn: b.meta.en,
      extractLeadFr: b.extractLead.fr,
      extractLeadEn: b.extractLead.en,
      sections: b.sections.length > 0 ? b.sections : [],
    })
  }

  function addSection() {
    setForm({
      ...form,
      sections: [
        ...form.sections,
        { heading: { fr: 'Nouvelle section', en: 'New section' }, paragraphs: [{ fr: '', en: '' }] },
      ],
    })
  }

  function removeSection(idx: number) {
    setForm({ ...form, sections: form.sections.filter((_, i) => i !== idx) })
  }

  function updateSectionHeading(idx: number, lang: 'fr' | 'en', val: string) {
    const next = form.sections.slice()
    const current = next[idx]!
    next[idx] = { ...current, heading: { ...current.heading, [lang]: val } }
    setForm({ ...form, sections: next })
  }

  function updateSectionParagraph(sIdx: number, pIdx: number, lang: 'fr' | 'en', val: string) {
    const next = form.sections.slice()
    const sec = next[sIdx]!
    const paragraphs = sec.paragraphs.slice()
    paragraphs[pIdx] = { ...paragraphs[pIdx]!, [lang]: val }
    next[sIdx] = { ...sec, paragraphs }
    setForm({ ...form, sections: next })
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const cleanSections = form.sections
        .map((sec) => ({
          heading: sec.heading,
          paragraphs: sec.paragraphs.filter((p) => p.fr.trim() || p.en.trim()),
        }))
        .filter((sec) => (sec.heading.fr.trim() || sec.heading.en.trim()) && sec.paragraphs.length > 0)

      const payload = {
        slug: form.slug.trim() || slugify(form.titleFr),
        file: form.file.trim(),
        image: form.image.trim() || undefined,
        pages: Number(form.pages) || 0,
        heavy: form.heavy,
        sortOrder: Number(form.sortOrder) || 1,
        kicker: { fr: form.kickerFr, en: form.kickerEn },
        title: { fr: form.titleFr, en: form.titleEn },
        subtitle: { fr: form.subtitleFr, en: form.subtitleEn },
        meta: { fr: form.metaFr, en: form.metaEn },
        extractLead: { fr: form.extractLeadFr, en: form.extractLeadEn },
        sections: cleanSections,
      }

      if (editingSlug === 'new') {
        await createAdminBilan(token, payload)
        onNotify('Nouveau bilan PDF ajouté au site.')
      } else if (editingSlug) {
        await updateAdminBilan(token, editingSlug, payload)
        onNotify('Bilan et PDF mis à jour.')
      }
      setEditingSlug(null)
      await qc.invalidateQueries({ queryKey: ['bilans'] })
      await qc.invalidateQueries({ queryKey: ['bilan'] })
      await onReload()
    } catch (err) {
      onNotify(extractApiError(err, 'Erreur lors de l’enregistrement du bilan.'), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(b: AdminBilanRecord) {
    if (!window.confirm(`Supprimer le bilan « ${b.title.fr} » ?`)) return
    try {
      await deleteAdminBilan(token, b.slug)
      await qc.invalidateQueries({ queryKey: ['bilans'] })
      await onReload()
      onNotify('Bilan supprimé.')
    } catch (err) {
      onNotify(extractApiError(err), 'error')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-base-300 bg-white p-5 shadow-sm">
        <div>
          <h3 className="font-display text-lg font-bold text-navy">Bilans Officiels & Documents PDF</h3>
          <p className="text-xs text-neutral/60">
            Ajoutez, modifiez ou supprimez les bilans, leurs extraits descriptifs, leurs visuels et les fichiers PDF téléchargeables.
          </p>
        </div>
        <button type="button" onClick={openNew} className="btn btn-secondary btn-sm rounded-full text-white">
          + Ajouter un bilan PDF
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {bilans.map((b) => (
          <article key={b.slug} className="flex flex-col overflow-hidden rounded-xl border border-base-300 bg-white shadow-sm">
            {b.image ? (
              <div className="h-32 w-full bg-navy">
                <img src={b.image} alt={b.title.fr} className="h-full w-full object-cover" />
              </div>
            ) : null}
            <div className="flex flex-1 flex-col p-5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold uppercase text-magenta">{b.kicker.fr}</span>
                <span className="rounded-full border border-navy/20 px-2.5 py-0.5 text-[10px] font-medium text-navy/70 whitespace-nowrap">
                  {b.meta.fr}
                </span>
              </div>
              <h4 className="font-display mt-2 text-base font-bold text-navy">{b.title.fr}</h4>
              <p className="mt-1 flex-1 text-neutral/70 line-clamp-2">{b.subtitle.fr}</p>
              <div className="mt-3 rounded-lg bg-base-200/60 px-3 py-2 font-mono text-[10px] text-navy truncate">
                PDF : {b.file}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-base-200 pt-3">
                <a
                  href={`/bilans/${b.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-navy hover:underline"
                >
                  Lire en ligne ↗
                </a>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => openEdit(b)} className="btn btn-outline btn-xs">
                    Modifier
                  </button>
                  <button type="button" onClick={() => void handleDelete(b)} className="btn btn-ghost btn-xs text-error">
                    Suppr.
                  </button>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>

      {editingSlug ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-base-200 pb-4">
              <h4 className="font-display text-xl font-bold text-navy">
                {editingSlug === 'new' ? 'Ajouter un bilan PDF' : 'Modifier le bilan & PDF'}
              </h4>
              <button type="button" onClick={() => setEditingSlug(null)} className="btn btn-ghost btn-sm btn-circle">
                ✕
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="font-semibold text-navy">Slug URL *</label>
                  <input
                    required
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    placeholder="ex: bilan-kinshasa-2026"
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">Nombre de pages</label>
                  <input
                    type="number"
                    min={0}
                    value={form.pages}
                    onChange={(e) => setForm({ ...form, pages: Number(e.target.value) })}
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">Ordre d’affichage</label>
                  <input
                    type="number"
                    min={1}
                    value={form.sortOrder}
                    onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex cursor-pointer items-center gap-2 font-semibold text-navy">
                    <input
                      type="checkbox"
                      checked={form.heavy}
                      onChange={(e) => setForm({ ...form, heavy: e.target.checked })}
                      className="checkbox checkbox-sm"
                    />
                    Fichier volumineux
                  </label>
                </div>
              </div>

              <MediaField
                token={token}
                kind="pdf"
                label="Document PDF complet * (téléverser un nouveau PDF ou sélectionner un fichier)"
                value={form.file}
                onChange={(url) => setForm({ ...form, file: url })}
                assets={assets}
                onUploaded={onReload}
                onNotify={onNotify}
                required
              />

              <MediaField
                token={token}
                kind="image"
                label="Image de couverture (optionnelle)"
                value={form.image}
                onChange={(url) => setForm({ ...form, image: url })}
                assets={assets}
                onUploaded={onReload}
                onNotify={onNotify}
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-semibold text-navy">Sur-titre (FR) *</label>
                  <input
                    required
                    value={form.kickerFr}
                    onChange={(e) => setForm({ ...form, kickerFr: e.target.value })}
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">Kicker (EN) *</label>
                  <input
                    required
                    value={form.kickerEn}
                    onChange={(e) => setForm({ ...form, kickerEn: e.target.value })}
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
                        slug: editingSlug === 'new' && !form.slug ? slugify(e.target.value) : form.slug,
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
                  <label className="font-semibold text-navy">Sous-titre / Description carte (FR) *</label>
                  <textarea
                    required
                    rows={2}
                    value={form.subtitleFr}
                    onChange={(e) => setForm({ ...form, subtitleFr: e.target.value })}
                    className="textarea textarea-bordered textarea-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">Subtitle (EN) *</label>
                  <textarea
                    required
                    rows={2}
                    value={form.subtitleEn}
                    onChange={(e) => setForm({ ...form, subtitleEn: e.target.value })}
                    className="textarea textarea-bordered textarea-sm mt-1 w-full"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-semibold text-navy">Badge méta (FR) *</label>
                  <input
                    required
                    value={form.metaFr}
                    onChange={(e) => setForm({ ...form, metaFr: e.target.value })}
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">Meta label (EN) *</label>
                  <input
                    required
                    value={form.metaEn}
                    onChange={(e) => setForm({ ...form, metaEn: e.target.value })}
                    className="input input-bordered input-sm mt-1 w-full"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-semibold text-navy">Chapeau de l’extrait (FR) *</label>
                  <textarea
                    required
                    rows={2}
                    value={form.extractLeadFr}
                    onChange={(e) => setForm({ ...form, extractLeadFr: e.target.value })}
                    className="textarea textarea-bordered textarea-sm mt-1 w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold text-navy">Extract intro (EN) *</label>
                  <textarea
                    required
                    rows={2}
                    value={form.extractLeadEn}
                    onChange={(e) => setForm({ ...form, extractLeadEn: e.target.value })}
                    className="textarea textarea-bordered textarea-sm mt-1 w-full"
                  />
                </div>
              </div>

              <div className="space-y-3 rounded-xl border border-base-300 bg-base-200/30 p-4">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-navy">Chapitres / Extraits affichés avant le lecteur PDF</p>
                  <button type="button" onClick={addSection} className="btn btn-outline btn-xs rounded-full">
                    + Ajouter une section
                  </button>
                </div>
                {form.sections.map((sec, sIdx) => (
                  <div key={sIdx} className="rounded-lg border border-base-300 bg-white p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-magenta">Section {sIdx + 1}</span>
                      <button
                        type="button"
                        onClick={() => removeSection(sIdx)}
                        className="btn btn-ghost btn-xs text-error"
                      >
                        Retirer section
                      </button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        placeholder="Titre section (FR)"
                        value={sec.heading.fr}
                        onChange={(e) => updateSectionHeading(sIdx, 'fr', e.target.value)}
                        className="input input-bordered input-xs w-full"
                      />
                      <input
                        placeholder="Section heading (EN)"
                        value={sec.heading.en}
                        onChange={(e) => updateSectionHeading(sIdx, 'en', e.target.value)}
                        className="input input-bordered input-xs w-full"
                      />
                    </div>
                    {sec.paragraphs.map((p, pIdx) => (
                      <div key={pIdx} className="grid gap-2 sm:grid-cols-2">
                        <textarea
                          rows={2}
                          placeholder="Paragraphe (FR)"
                          value={p.fr}
                          onChange={(e) => updateSectionParagraph(sIdx, pIdx, 'fr', e.target.value)}
                          className="textarea textarea-bordered textarea-xs w-full"
                        />
                        <textarea
                          rows={2}
                          placeholder="Paragraph (EN)"
                          value={p.en}
                          onChange={(e) => updateSectionParagraph(sIdx, pIdx, 'en', e.target.value)}
                          className="textarea textarea-bordered textarea-xs w-full"
                        />
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 border-t border-base-200 pt-4">
                <button type="button" onClick={() => setEditingSlug(null)} className="btn btn-ghost btn-sm rounded-full">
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
