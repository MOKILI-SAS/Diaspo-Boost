import { useRef, useState } from 'react'
import { extractApiError, formatBytes, uploadMediaFile, type MediaAssetItem } from './adminApi'

export function MediaField({
  token,
  kind,
  label,
  value,
  onChange,
  assets,
  onUploaded,
  onNotify,
  required = false,
}: {
  token: string
  kind: 'image' | 'pdf'
  label: string
  value: string
  onChange: (url: string) => void
  assets: MediaAssetItem[]
  onUploaded?: () => Promise<void>
  onNotify: (msg: string, type?: 'success' | 'error') => void
  required?: boolean
}) {
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [uploading, setUploading] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)

  const matchingAssets = assets.filter((a) => a.kind === kind)

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploading(true)
    try {
      const uploaded = await uploadMediaFile(token, file, kind)
      onChange(uploaded.url)
      if (onUploaded) await onUploaded()
      onNotify(`${kind === 'pdf' ? 'PDF' : 'Image'} téléversé(e) : ${uploaded.filename}`)
    } catch (err) {
      onNotify(extractApiError(err, 'Échec du téléversement du fichier.'), 'error')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="rounded-xl border border-base-300 bg-base-200/40 p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-semibold text-navy">{label}</label>
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileRef}
            type="file"
            accept={kind === 'pdf' ? '.pdf,application/pdf' : '.jpg,.jpeg,.png,.webp,.svg,image/*'}
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="btn btn-secondary btn-xs rounded-full text-white"
          >
            {uploading ? 'Envoi…' : kind === 'pdf' ? 'Téléverser PDF ↑' : 'Téléverser Image ↑'}
          </button>
          <button
            type="button"
            onClick={() => setPickerOpen(!pickerOpen)}
            className="btn btn-outline btn-xs rounded-full"
          >
            {pickerOpen ? 'Fermer médiathèque' : `Choisir (${matchingAssets.length})`}
          </button>
          {value ? (
            <button
              type="button"
              onClick={() => onChange('')}
              className="btn btn-ghost btn-xs text-error"
              title="Retirer le fichier"
            >
              Retirer ✕
            </button>
          ) : null}
        </div>
      </div>

      <input
        type="text"
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={kind === 'pdf' ? '/docs/mon-bilan.pdf ou /uploads/pdfs/...' : '/editions/photo.jpg ou /uploads/images/...'}
        className="input input-bordered input-xs w-full bg-white font-mono"
      />

      {value && kind === 'image' ? (
        <div className="flex items-center gap-3 pt-1">
          <img
            src={value}
            alt="Aperçu"
            className="h-16 w-24 rounded-lg border border-base-300 object-cover bg-navy"
          />
          <a href={value} target="_blank" rel="noopener noreferrer" className="text-[11px] text-navy underline">
            Ouvrir l’image ↗
          </a>
        </div>
      ) : null}

      {value && kind === 'pdf' ? (
        <div className="flex items-center gap-3 pt-1">
          <span className="badge badge-outline border-magenta text-magenta text-[10px]">PDF actif</span>
          <a href={value} target="_blank" rel="noopener noreferrer" className="text-[11px] font-semibold text-navy underline">
            Tester l’ouverture du PDF ↗
          </a>
        </div>
      ) : null}

      {pickerOpen ? (
        <div className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-base-300 bg-white p-2 grid gap-2 sm:grid-cols-2">
          {matchingAssets.length === 0 ? (
            <p className="col-span-2 p-3 text-center text-[11px] text-neutral/50">Aucun fichier disponible.</p>
          ) : (
            matchingAssets.map((asset) => (
              <button
                key={asset.url}
                type="button"
                onClick={() => {
                  onChange(asset.url)
                  setPickerOpen(false)
                }}
                className={`flex items-center gap-2 rounded-lg border p-1.5 text-left transition hover:border-navy ${
                  value === asset.url ? 'border-magenta bg-magenta/5' : 'border-base-200'
                }`}
              >
                {kind === 'image' ? (
                  <img src={asset.url} alt={asset.filename} className="h-10 w-12 shrink-0 rounded object-cover bg-navy" />
                ) : (
                  <span className="flex h-10 w-12 shrink-0 items-center justify-center rounded bg-navy/10 text-[10px] font-bold text-navy">
                    PDF
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-semibold text-navy">{asset.filename}</p>
                  <p className="text-[10px] text-neutral/50">
                    {formatBytes(asset.size)} · {asset.source === 'upload' ? 'Importé' : 'Officiel'}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      ) : null}
    </div>
  )
}
