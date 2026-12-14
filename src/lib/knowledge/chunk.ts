/**
 * chunk — troceado (chunking) determinista para la ingesta de la base de
 * conocimiento.
 *
 * Reglas de diseño:
 * - Determinista: el mismo texto normalizado + las mismas opciones producen
 *   SIEMPRE exactamente los mismos chunks (mismo texto, mismo orden, mismo
 *   índice). Esto es lo que permite content hashes estables e idempotencia.
 * - Sin I/O ni estado: función pura, trivial de testear.
 * - Respeta límites naturales (párrafo → frase → palabra → carácter) antes de
 *   cortar de forma dura, para no partir palabras salvo que sea inevitable.
 *
 * IMPORTANTE: el input debe estar ya normalizado (ver `normalizeContent`).
 */

import { CHUNK_DEFAULTS } from './constants'
import { splitParagraphs } from './normalize'

export interface ChunkOptions {
  /** Tamaño máximo (en caracteres) de un chunk. */
  maxChars: number
  /** Solape (en caracteres) que se antepone a cada chunk salvo el primero. */
  overlapChars: number
}

export interface KbChunk {
  /** Índice 0-based estable dentro del documento. */
  index: number
  /** Texto del chunk (incluye el solape cuando aplica). */
  content: string
}

const BLOCK_SEPARATOR = '\n\n'
const OVERLAP_SEPARATOR = ' '

const resolveOptions = (options?: Partial<ChunkOptions>): ChunkOptions => {
  const maxChars = Math.max(1, Math.floor(options?.maxChars ?? CHUNK_DEFAULTS.maxChars))
  const rawOverlap = Math.max(0, Math.floor(options?.overlapChars ?? CHUNK_DEFAULTS.overlapChars))
  // El solape nunca puede alcanzar el tamaño de un chunk: se limita a la mitad
  // para garantizar progreso y evitar duplicar un chunk entero en el siguiente.
  const overlapChars = Math.min(rawOverlap, Math.floor(maxChars / 2))
  return { maxChars, overlapChars }
}

/** Divide una frase larga en trozos <= maxChars respetando palabras. */
const splitByWords = (sentence: string, maxChars: number): string[] => {
  const words = sentence.split(' ').filter(Boolean)
  const blocks: string[] = []
  let current = ''

  for (const word of words) {
    if (word.length > maxChars) {
      if (current) {
        blocks.push(current)
        current = ''
      }
      for (let i = 0; i < word.length; i += maxChars) {
        blocks.push(word.slice(i, i + maxChars))
      }
      continue
    }
    const candidate = current ? `${current} ${word}` : word
    if (candidate.length > maxChars) {
      if (current) blocks.push(current)
      current = word
    } else {
      current = candidate
    }
  }
  if (current) blocks.push(current)
  return blocks
}

/** Divide un párrafo largo en frases y, si hace falta, en palabras. */
const splitParagraph = (paragraph: string, maxChars: number): string[] => {
  if (paragraph.length <= maxChars) return [paragraph]

  const sentences = paragraph.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) ?? [paragraph]
  const blocks: string[] = []

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim()
    if (!sentence) continue
    if (sentence.length <= maxChars) {
      blocks.push(sentence)
    } else {
      blocks.push(...splitByWords(sentence, maxChars))
    }
  }
  return blocks
}

/** Convierte el documento en bloques atómicos, cada uno <= maxChars. */
const buildBlocks = (normalized: string, maxChars: number): string[] => {
  const paragraphs = splitParagraphs(normalized)
  const blocks: string[] = []
  for (const paragraph of paragraphs) {
    blocks.push(...splitParagraph(paragraph, maxChars))
  }
  return blocks
}

/** Empaqueta bloques en chunks base (sin solape) de forma voraz. */
const packBlocks = (blocks: string[], maxChars: number): string[] => {
  const chunks: string[] = []
  let current = ''

  for (const block of blocks) {
    if (!current) {
      current = block
      continue
    }
    const candidate = `${current}${BLOCK_SEPARATOR}${block}`
    if (candidate.length > maxChars) {
      chunks.push(current)
      current = block
    } else {
      current = candidate
    }
  }
  if (current) chunks.push(current)
  return chunks
}

/** Calcula el solape a anteponer, cortado en frontera de palabra. */
const overlapTail = (previous: string, overlapChars: number): string => {
  if (overlapChars <= 0) return ''
  if (previous.length <= overlapChars) return previous
  const slice = previous.slice(previous.length - overlapChars)
  const spaceIdx = slice.indexOf(' ')
  return spaceIdx === -1 ? slice : slice.slice(spaceIdx + 1)
}

/**
 * Trocea texto normalizado en chunks deterministas.
 *
 * @param normalized Texto YA normalizado (ver `normalizeContent`).
 * @param options    Sobrescribe los valores por defecto de `CHUNK_DEFAULTS`.
 */
export const chunkText = (normalized: string, options?: Partial<ChunkOptions>): KbChunk[] => {
  const { maxChars, overlapChars } = resolveOptions(options)
  const trimmed = (normalized ?? '').trim()
  if (!trimmed) return []

  const baseChunks = packBlocks(buildBlocks(trimmed, maxChars), maxChars)

  return baseChunks.map((content, index) => {
    if (index === 0 || overlapChars === 0) return { index, content }
    const tail = overlapTail(baseChunks[index - 1], overlapChars).trim()
    const withOverlap = tail ? `${tail}${OVERLAP_SEPARATOR}${content}` : content
    return { index, content: withOverlap }
  })
}
