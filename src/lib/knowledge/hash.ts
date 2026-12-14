/**
 * hash — content hashes deterministas (SHA-256) para idempotencia.
 *
 * Se calculan siempre sobre texto ya normalizado. Dos ingestas del mismo
 * contenido producen los mismos hashes, de modo que:
 *  - un chunk cuyo hash ya existe para la versión NO se re-inserta ni se
 *    re-embebe (ahorro de coste y llamadas al proveedor de embeddings);
 *  - el hash de la versión completa permite detectar «ya está al día» y evitar
 *    trabajo redundante.
 */

import { createHash } from 'node:crypto'

/** SHA-256 hex de una cadena UTF-8. */
export const contentHash = (text: string): string =>
  createHash('sha256').update(text, 'utf8').digest('hex')

/**
 * Hash de la versión completa. Prefija con el número de chunks para que dos
 * documentos que normalizan igual pero trocean distinto (p. ej. otro maxChars)
 * no colisionen.
 */
export const versionContentHash = (normalized: string, chunkCount: number): string =>
  contentHash(`${chunkCount}:${normalized}`)
