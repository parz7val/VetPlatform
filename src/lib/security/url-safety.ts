/**
 * Utilidades de seguridad para validación de URLs y escape HTML.
 * Previene Open Redirects (incluyendo `/\evil.com`), XSS por esquemas peligrosos
 * (`javascript:`, `data:`) e inyección HTML en plantillas de correo.
 */

const CONTROL_CHARS_RE = /[\x00-\x1f\x7f]/

/**
 * Verifica que `url` sea una ruta interna relativa segura (comienza por `/` sin `//`, `/\`,
 * esquemas externos ni caracteres de control).
 */
export function isSafeInternalPath(url: unknown): url is string {
  if (typeof url !== 'string' || url.length === 0) return false
  if (CONTROL_CHARS_RE.test(url)) return false
  if (!url.startsWith('/')) return false
  if (url.startsWith('//') || url.startsWith('/\\')) return false
  try {
    const parsed = new URL(url, 'https://petfhans.local')
    return parsed.origin === 'https://petfhans.local' && parsed.pathname.startsWith('/')
  } catch {
    return false
  }
}

/**
 * Verifica que `url` sea una URL HTTP(S) absoluta válida, bloqueando `javascript:`, `data:`, etc.
 */
export function isSafeHttpUrl(url: unknown, options: { httpsOnly?: boolean } = {}): url is string {
  if (typeof url !== 'string') return false
  const trimmed = url.trim()
  if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return false
  try {
    const parsed = new URL(trimmed)
    if (options.httpsOnly) {
      return parsed.protocol === 'https:'
    }
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

/**
 * Escapa entidades HTML peligrosas para interpolación segura en plantillas HTML.
 */
export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return ''
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Sanitiza un enlace para atributos `href` en correos electrónicos (solo `http:` / `https:`).
 */
export function sanitizeEmailHref(url: unknown, fallback = 'https://example.com'): string {
  if (isSafeHttpUrl(url)) {
    return escapeHtml(url.trim())
  }
  return escapeHtml(fallback)
}
