/**
 * VETPLATFORM · Media MIME Sniffer & Format Resolver
 *
 * Robust detection of media types, particularly for WhatsApp videos,
 * mobile uploads with empty or generic MIME types ('application/octet-stream'),
 * and legacy/modern container formats (.mp4, .3gp, .mov, .webm, .mkv).
 */

export const ALLOWED_IMAGE_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
] as const

export const ALLOWED_VIDEO_MIMES = [
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/3gpp',
  'video/3gpp2',
  'video/x-m4v',
  'video/x-matroska',
  'video/ogg',
] as const

export const ALLOWED_DOCUMENT_MIMES = [
  'application/pdf',
  'text/plain',
] as const

export const ALLOWED_MEDIA_MIMES = [
  ...ALLOWED_IMAGE_MIMES,
  ...ALLOWED_VIDEO_MIMES,
  ...ALLOWED_DOCUMENT_MIMES,
] as const

export const MAX_IMAGE_SIZE_BYTES = 15 * 1024 * 1024 // 15MB
export const MAX_VIDEO_SIZE_BYTES = 200 * 1024 * 1024 // 200MB
export const MAX_DOCUMENT_SIZE_BYTES = 25 * 1024 * 1024 // 25MB

const EXTENSION_TO_MIME: Record<string, string> = {
  // Videos (WhatsApp & camera formats)
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  '3gp': 'video/3gpp',
  '3gpp': 'video/3gpp',
  '3g2': 'video/3gpp2',
  '3gpp2': 'video/3gpp2',
  webm: 'video/webm',
  mkv: 'video/x-matroska',
  ogv: 'video/ogg',
  ogg: 'video/ogg',

  // Images
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  heif: 'image/heif',

  // Documents
  pdf: 'application/pdf',
  txt: 'text/plain',
}

const GENERIC_MIMES = new Set([
  '',
  'application/octet-stream',
  'binary/octet-stream',
  'application/x-download',
  'application/download',
  'application/unknown',
])

/**
 * Extracts clean extension from filename or URL (ignoring query strings and hash).
 */
export function extractExtension(filenameOrUrl: string): string {
  if (!filenameOrUrl) return ''
  try {
    const clean = filenameOrUrl.split('?')[0].split('#')[0]
    const lastDot = clean.lastIndexOf('.')
    if (lastDot === -1 || lastDot === clean.length - 1) return ''
    return clean.slice(lastDot + 1).toLowerCase().trim()
  } catch {
    return ''
  }
}

/**
 * Sniffs magic bytes from binary header if available.
 */
function sniffMagicBytes(buffer: Uint8Array | ArrayBuffer | Buffer): string | null {
  const bytes = buffer instanceof Uint8Array 
    ? buffer 
    : new Uint8Array(buffer)

  if (bytes.length < 4) return null

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg'
  }

  // PNG: 89 50 4E 47 (0x89 'P' 'N' 'G')
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'image/png'
  }

  // GIF: 'G' 'I' 'F' '8'
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return 'image/gif'
  }

  // PDF: '%PDF' (0x25 0x50 0x44 0x46)
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return 'application/pdf'
  }

  // WebP: RIFF....WEBP (bytes 0-3 = 'RIFF', bytes 8-11 = 'WEBP')
  if (bytes.length >= 12) {
    if (
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
    ) {
      return 'image/webp'
    }
  }

  // Matroska / WebM: EBML header 1A 45 DF A3
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    // Check if docType contains webm
    const headerSlice = Array.from(bytes.slice(0, 64))
      .map(b => String.fromCharCode(b))
      .join('')
    if (headerSlice.includes('webm')) {
      return 'video/webm'
    }
    return 'video/x-matroska'
  }

  // ISO Base Media File Format (MP4, QuickTime, 3GP, M4V)
  // Bytes 4-7 equal 'ftyp' (0x66 0x74 0x79 0x70)
  if (bytes.length >= 12 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = Array.from(bytes.slice(8, 12))
      .map(b => String.fromCharCode(b))
      .join('')
      .toLowerCase()

    if (brand.startsWith('3g') || brand.includes('3gp')) {
      return 'video/3gpp'
    }
    if (brand === 'qt  ') {
      return 'video/quicktime'
    }
    if (brand.startsWith('m4v')) {
      return 'video/mp4'
    }
    return 'video/mp4'
  }

  // QuickTime movie atom: bytes 4-7 = 'moov'
  if (bytes.length >= 8 && bytes[4] === 0x6d && bytes[5] === 0x6f && bytes[6] === 0x6f && bytes[7] === 0x76) {
    return 'video/quicktime'
  }

  return null
}

/**
 * Resolves the actual MIME type of a file by examining magic bytes,
 * declared MIME, and file extension.
 */
export function resolveMediaMime(
  filenameOrUrl: string,
  declaredMime?: string | null,
  buffer?: Uint8Array | ArrayBuffer | Buffer | null
): string {
  const normalizedDeclared = (declaredMime || '').trim().toLowerCase()
  const isGeneric = GENERIC_MIMES.has(normalizedDeclared)

  // 1. Try magic bytes if buffer is provided
  if (buffer) {
    const magicMime = sniffMagicBytes(buffer)
    if (magicMime) return magicMime
  }

  // 2. If declared MIME is specific and valid, check if it's accepted or known
  if (!isGeneric && normalizedDeclared) {
    // Standardize quicktime alias
    if (normalizedDeclared === 'video/mov') return 'video/quicktime'
    // Standardize 3gpp alias
    if (normalizedDeclared === 'video/3gp') return 'video/3gpp'
    return normalizedDeclared
  }

  // 3. Fall back to extension sniffing
  const ext = extractExtension(filenameOrUrl)
  if (ext && EXTENSION_TO_MIME[ext]) {
    return EXTENSION_TO_MIME[ext]
  }

  // 4. Return declared if present, or generic octet-stream
  return normalizedDeclared || 'application/octet-stream'
}

/**
 * Checks if a given file/MIME represents a video format.
 */
export function isVideo(
  filenameOrUrl: string,
  declaredMime?: string | null
): boolean {
  const mime = resolveMediaMime(filenameOrUrl, declaredMime)
  if (mime.startsWith('video/')) return true

  const ext = extractExtension(filenameOrUrl)
  return ['mp4', 'm4v', 'mov', '3gp', '3gpp', '3g2', '3gpp2', 'webm', 'mkv', 'ogv', 'avi'].includes(ext)
}

/**
 * Checks if a given file/MIME represents an image format.
 */
export function isImage(
  filenameOrUrl: string,
  declaredMime?: string | null
): boolean {
  const mime = resolveMediaMime(filenameOrUrl, declaredMime)
  if (mime.startsWith('image/')) return true

  const ext = extractExtension(filenameOrUrl)
  return ['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif'].includes(ext)
}

/**
 * Checks if a given file/MIME represents a document format.
 */
export function isDocument(
  filenameOrUrl: string,
  declaredMime?: string | null
): boolean {
  const mime = resolveMediaMime(filenameOrUrl, declaredMime)
  if (mime === 'application/pdf' || mime === 'text/plain') return true

  const ext = extractExtension(filenameOrUrl)
  return ['pdf', 'txt'].includes(ext)
}

/**
 * Checks if a file is supported by the platform (image, video, or clinical doc).
 */
export function isSupportedMedia(
  filenameOrUrl: string,
  declaredMime?: string | null
): boolean {
  const mime = resolveMediaMime(filenameOrUrl, declaredMime)
  if ((ALLOWED_MEDIA_MIMES as readonly string[]).includes(mime)) {
    return true
  }

  const ext = extractExtension(filenameOrUrl)
  return Boolean(ext && EXTENSION_TO_MIME[ext])
}

/**
 * Resolves the database file_type ('photo' | 'video' | 'document' | 'other').
 */
export function resolveFileType(
  filenameOrUrl: string,
  declaredMime?: string | null,
  requestedType?: string
): 'photo' | 'video' | 'document' | 'other' {
  if (isVideo(filenameOrUrl, declaredMime)) {
    return 'video'
  }
  if (isImage(filenameOrUrl, declaredMime)) {
    return 'photo'
  }
  if (isDocument(filenameOrUrl, declaredMime)) {
    return requestedType === 'document' ? 'document' : 'other'
  }
  if (requestedType === 'photo' || requestedType === 'video' || requestedType === 'document') {
    return requestedType
  }
  return 'other'
}

/**
 * Returns the maximum allowed upload size in bytes for a given MIME type.
 */
export function getMaxAllowedSize(mime: string): number {
  if (mime.startsWith('video/')) return MAX_VIDEO_SIZE_BYTES
  if (mime === 'application/pdf') return MAX_DOCUMENT_SIZE_BYTES
  return MAX_IMAGE_SIZE_BYTES
}

/**
 * Comprehensive upload validation for API routes and frontends.
 */
export function validateFileUpload(
  filename: string,
  size: number,
  declaredMime?: string | null,
  buffer?: Uint8Array | ArrayBuffer | Buffer | null
): {
  valid: boolean
  error?: string
  resolvedMime: string
  fileType: 'photo' | 'video' | 'document' | 'other'
} {
  const resolvedMime = resolveMediaMime(filename, declaredMime, buffer)
  const fileType = resolveFileType(filename, resolvedMime)

  const isAllowed = (ALLOWED_MEDIA_MIMES as readonly string[]).includes(resolvedMime)
  if (!isAllowed) {
    return {
      valid: false,
      error: 'Formato de archivo no soportado. Se permiten fotos (JPG, PNG, WebP), vídeos (MP4, MOV, 3GP, WebM) y documentos PDF.',
      resolvedMime,
      fileType,
    }
  }

  const maxSize = getMaxAllowedSize(resolvedMime)
  if (size > maxSize) {
    const maxMb = Math.round(maxSize / (1024 * 1024))
    return {
      valid: false,
      error: `El archivo supera el tamaño máximo permitido (${maxMb}MB).`,
      resolvedMime,
      fileType,
    }
  }

  return {
    valid: true,
    resolvedMime,
    fileType,
  }
}
