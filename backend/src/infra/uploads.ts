import { existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import multer from 'multer'
import { badRequest, notFound } from './errors.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const uploadsRoot = path.resolve(here, '../../uploads')
const frontendPublicRoot = path.resolve(here, '../../../frontend/public')

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.svg'])
const PDF_EXTS = new Set(['.pdf'])

export function getUploadsRoot(): string {
  mkdirSync(path.join(uploadsRoot, 'images'), { recursive: true })
  mkdirSync(path.join(uploadsRoot, 'pdfs'), { recursive: true })
  return uploadsRoot
}

function sanitizeBaseName(original: string): string {
  const ext = path.extname(original)
  const base = path.basename(original, ext)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return base || 'fichier'
}

export const uploadMiddleware = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const root = getUploadsRoot()
      const ext = path.extname(file.originalname).toLowerCase()
      const requestedKind = typeof req.query['kind'] === 'string' ? req.query['kind'] : undefined
      const isPdf = requestedKind === 'pdf' || PDF_EXTS.has(ext) || file.mimetype === 'application/pdf'
      cb(null, path.join(root, isPdf ? 'pdfs' : 'images'))
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase()
      const clean = sanitizeBaseName(file.originalname)
      cb(null, `${clean}-${Date.now()}${ext}`)
    },
  }),
  limits: { fileSize: 30 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase()
    const requestedKind = typeof req.query['kind'] === 'string' ? req.query['kind'] : undefined
    if (requestedKind === 'pdf') {
      if (!PDF_EXTS.has(ext) && file.mimetype !== 'application/pdf') {
        cb(badRequest('Seuls les fichiers PDF (.pdf) sont acceptés.'))
        return
      }
      cb(null, true)
      return
    }
    if (requestedKind === 'image') {
      if (!IMAGE_EXTS.has(ext)) {
        cb(badRequest('Formats image acceptés : .jpg, .jpeg, .png, .webp, .svg.'))
        return
      }
      cb(null, true)
      return
    }
    if (IMAGE_EXTS.has(ext) || PDF_EXTS.has(ext)) {
      cb(null, true)
      return
    }
    cb(badRequest('Type de fichier non supporté. Utilisez une image (.jpg, .png, .webp) ou un PDF (.pdf).'))
  },
})

export interface MediaAssetItem {
  kind: 'image' | 'pdf'
  filename: string
  url: string
  size: number
  source: 'upload' | 'builtin'
  updatedAt: string
}

function scanDir(dir: string, urlPrefix: string, kind: 'image' | 'pdf', source: 'upload' | 'builtin'): MediaAssetItem[] {
  if (!existsSync(dir)) return []
  const allowed = kind === 'pdf' ? PDF_EXTS : IMAGE_EXTS
  return readdirSync(dir)
    .filter((name) => allowed.has(path.extname(name).toLowerCase()))
    .map((name) => {
      const st = statSync(path.join(dir, name))
      return {
        kind,
        filename: name,
        url: `${urlPrefix}/${name}`,
        size: st.size,
        source,
        updatedAt: st.mtime.toISOString(),
      }
    })
}

export function listAllMedia(): MediaAssetItem[] {
  const root = getUploadsRoot()
  const items: MediaAssetItem[] = [
    ...scanDir(path.join(root, 'images'), '/uploads/images', 'image', 'upload'),
    ...scanDir(path.join(root, 'pdfs'), '/uploads/pdfs', 'pdf', 'upload'),
    ...scanDir(path.join(frontendPublicRoot, 'editions'), '/editions', 'image', 'builtin'),
    ...scanDir(path.join(frontendPublicRoot, 'brand'), '/brand', 'image', 'builtin'),
    ...scanDir(path.join(frontendPublicRoot, 'docs'), '/docs', 'pdf', 'builtin'),
  ]
  return items.sort((a, b) => (a.source === b.source ? b.updatedAt.localeCompare(a.updatedAt) : a.source === 'upload' ? -1 : 1))
}

export function deleteUploadedMedia(kind: string, filename: string): void {
  if (kind !== 'images' && kind !== 'pdfs') {
    throw badRequest('Catégorie média invalide.')
  }
  const safeName = path.basename(filename)
  if (!safeName || safeName !== filename || safeName.includes('..')) {
    throw badRequest('Nom de fichier invalide.')
  }
  const target = path.join(getUploadsRoot(), kind, safeName)
  if (!existsSync(target)) {
    throw notFound('Fichier introuvable.')
  }
  unlinkSync(target)
}
