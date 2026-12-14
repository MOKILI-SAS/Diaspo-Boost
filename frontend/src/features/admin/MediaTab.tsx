import { useRef, useState } from 'react'
import {
  deleteMediaAsset,
  extractApiError,
  formatBytes,
  uploadMediaFile,
  type MediaAssetItem,
} from './adminApi'

export function MediaTab({
  token,
  assets,
  onReload,
  onNotify,
}: {
  token: string
  assets: MediaAssetItem[]
  onReload: () => Promise<void>
  onNotify: (msg: string, type?: 'success' | 'error') => void
}) {
  const imgInput = useRef<HTMLInputElement | null>(null)
  const pdfInput = useRef<HTMLInputElement | null>(null)
  const [filterKind, setFilterKind] = useState<'all' | 'image' | 'pdf'>('all')
  const [uploading, setUploading] = useState(false)

  const filtered = assets.filter((a) => (filterKind === 'all' ? true : a.kind === filterKind))

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>, kind: 'image' | 'pdf') {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploading(true)
    try {
      const res = await uploadMediaFile(token, file, kind)
      await onReload()
      onNotify(`${kind === 'pdf' ? 'PDF' : 'Image'} importé(e) : ${res.filename}`)
    } catch (err) {
      onNotify(extractApiError(err, 'Erreur lors du téléversement.'), 'error')
    } finally {
      setUploading(false)
    }
  }

  async function handleDelete(item: MediaAssetItem) {
    if (item.source !== 'upload') return
    if (!window.confirm(`Supprimer définitivement le fichier « ${item.filename} » ?`)) return
    try {
      await deleteMediaAsset(token, item.kind === 'pdf' ? 'pdfs' : 'images', item.filename)
      await onReload()
      onNotify('Fichier supprimé de la médiathèque.')
    } catch (err) {
      onNotify(extractApiError(err), 'error')
    }
  }

  async function copyUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url)
      onNotify(`Lien copié : ${url}`)
    } catch {
      onNotify(url)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-base-300 bg-white p-5 shadow-sm">
        <div>
          <h3 className="font-display text-lg font-bold text-navy">Médiathèque (Images & Documents PDF)</h3>
          <p className="text-xs text-neutral/60">
            Téléversez de nouvelles images ou PDF, copiez leur lien ou supprimez les fichiers importés inutilisés.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={imgInput}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.svg,image/*"
            onChange={(e) => void handleUpload(e, 'image')}
            className="hidden"
          />
          <input
            ref={pdfInput}
            type="file"
            accept=".pdf,application/pdf"
            onChange={(e) => void handleUpload(e, 'pdf')}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => imgInput.current?.click()}
            className="btn btn-secondary btn-sm rounded-full text-white text-xs"
          >
            + Importer une Image
          </button>
          <button
            type="button"
            disabled={uploading}
            onClick={() => pdfInput.current?.click()}
            className="btn btn-primary btn-sm rounded-full text-white text-xs"
          >
            + Importer un PDF
          </button>
        </div>
      </div>

      <div className="flex gap-2">
        {(['all', 'image', 'pdf'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilterKind(k)}
            className={`btn btn-xs rounded-full ${filterKind === k ? 'btn-primary text-white' : 'btn-ghost text-navy'}`}
          >
            {k === 'all' ? `Tout (${assets.length})` : k === 'image' ? 'Images' : 'Documents PDF'}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {filtered.map((item) => (
          <div key={item.url} className="flex flex-col overflow-hidden rounded-xl border border-base-300 bg-white shadow-sm">
            {item.kind === 'image' ? (
              <div className="h-32 w-full bg-navy">
                <img src={item.url} alt={item.filename} className="h-full w-full object-cover" />
              </div>
            ) : (
              <div className="flex h-32 w-full flex-col items-center justify-center bg-navy/5 text-navy">
                <span className="rounded-lg bg-magenta px-3 py-1 font-display text-sm font-bold text-white">PDF</span>
                <span className="mt-2 text-[11px] font-medium text-neutral/60">{formatBytes(item.size)}</span>
              </div>
            )}
            <div className="flex flex-1 flex-col p-3 text-xs">
              <p className="truncate font-bold text-navy" title={item.filename}>
                {item.filename}
              </p>
              <p className="mt-0.5 text-[10px] text-neutral/50">
                {formatBytes(item.size)} · {item.source === 'upload' ? 'Importé CMS' : 'Fichier officiel'}
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-1 border-t border-base-200 pt-2">
                <button type="button" onClick={() => void copyUrl(item.url)} className="btn btn-ghost btn-xs text-navy">
                  Copier URL
                </button>
                <div className="flex items-center gap-1">
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-xs">
                    Ouvrir
                  </a>
                  {item.source === 'upload' ? (
                    <button
                      type="button"
                      onClick={() => void handleDelete(item)}
                      className="btn btn-ghost btn-xs text-error"
                    >
                      Suppr.
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
