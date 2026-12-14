/**
 * normalize — normalización determinista de texto para la base de conocimiento.
 *
 * Objetivo: dado el mismo texto lógico escrito con distintos finales de línea,
 * espacios invisibles o espaciado irregular, producir SIEMPRE la misma cadena.
 * Esto es la base de la idempotencia: los content hashes se calculan sobre el
 * texto ya normalizado, así ediciones puramente cosméticas no re-generan chunks
 * ni embeddings.
 *
 * Es una función pura (sin I/O ni estado) y por eso es trivial de testear.
 */

const ZERO_WIDTH = /[\u200B\u200C\u200D\u2060\uFEFF]/g
const NBSP_LIKE = /[\u00A0\u2007\u202F]/g
// Espacios/tabs horizontales (no incluye \n para preservar los saltos de línea).
const HORIZONTAL_WS = /[^\S\n]+/g

/**
 * Normaliza un bloque de texto de forma determinista.
 *
 * Pasos (en orden):
 * 1. Normalización Unicode NFC.
 * 2. Finales de línea CRLF / CR → LF.
 * 3. Eliminación de caracteres de ancho cero.
 * 4. Espacios no separables (NBSP, etc.) → espacio normal.
 * 5. Colapso de espacios/tabs horizontales consecutivos a un único espacio.
 * 6. Recorte del espacio al final de cada línea.
 * 7. Colapso de 2+ líneas en blanco a una sola (separación de párrafos estable).
 * 8. Recorte global de espacios en blanco de inicio y fin.
 */
export const normalizeContent = (input: string): string => {
  if (!input) return ''

  const withUnicodeNfc = input.normalize('NFC')
  const withLf = withUnicodeNfc.replace(/\r\n?/g, '\n')
  const withoutZeroWidth = withLf.replace(ZERO_WIDTH, '')
  const withPlainSpaces = withoutZeroWidth.replace(NBSP_LIKE, ' ')
  const collapsedSpaces = withPlainSpaces.replace(HORIZONTAL_WS, ' ')

  const trimmedLines = collapsedSpaces
    .split('\n')
    .map((line) => line.trim())
    .join('\n')

  const collapsedBlankLines = trimmedLines.replace(/\n{3,}/g, '\n\n')

  return collapsedBlankLines.trim()
}

/**
 * Divide texto normalizado en párrafos no vacíos usando la línea en blanco como
 * separador. Útil tanto para el chunking como para vistas previas.
 */
export const splitParagraphs = (normalized: string): string[] => {
  if (!normalized) return []
  return normalized
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0)
}
