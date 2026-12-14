/**
 * ingest — pipeline de ingesta server-side de una versión de artículo.
 *
 * Flujo determinista e idempotente:
 *   normalizar → trocear → hashear → (embeddings solo de lo nuevo) → conciliar
 *   los chunks en `kb.chunks`.
 *
 * Idempotencia:
 *  - El content hash de cada chunk se calcula sobre su texto. Un chunk cuyo hash
 *    ya existe para la versión NO se re-inserta ni se re-embebe.
 *  - Los chunks obsoletos (hash que ya no aparece) se eliminan, de modo que
 *    re-ingerir una versión editada converge al estado correcto.
 *  - El índice único `(article_version_id, content_hash)` protege también a
 *    nivel de BD frente a ejecuciones concurrentes (`ignoreDuplicates`).
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { KB_TABLES } from './constants'
import type { ChunkOptions } from './chunk'
import { chunkText } from './chunk'
import { contentHash, versionContentHash } from './hash'
import { normalizeContent } from './normalize'
import { embedTexts, getEmbeddingConfig } from './embeddings'
import { kb } from './kb-data'

export interface IngestParams {
  articleId: string
  versionId: string
  content: string
  options?: Partial<ChunkOptions>
}

export interface IngestResult {
  contentHash: string
  model: string
  totalChunks: number
  inserted: number
  deleted: number
  skipped: number
  alreadyUpToDate: boolean
}

const estimateTokens = (text: string): number => Math.max(1, Math.ceil(text.length / 4))

interface DesiredChunk {
  index: number
  content: string
  hash: string
}

/** Dedupe por hash preservando el primer índice (chunking determinista). */
const buildDesiredChunks = (content: string, options?: Partial<ChunkOptions>): DesiredChunk[] => {
  const normalized = normalizeContent(content)
  const chunks = chunkText(normalized, options)
  const seen = new Set<string>()
  const desired: DesiredChunk[] = []
  for (const chunk of chunks) {
    const hash = contentHash(chunk.content)
    if (seen.has(hash)) continue
    seen.add(hash)
    desired.push({ index: chunk.index, content: chunk.content, hash })
  }
  return desired
}

export const ingestVersion = async (
  admin: SupabaseClient,
  { articleId, versionId, content, options }: IngestParams,
): Promise<IngestResult> => {
  const normalized = normalizeContent(content)
  const desired = buildDesiredChunks(content, options)
  const versionHash = versionContentHash(normalized, desired.length)
  const config = getEmbeddingConfig()

  // Estado actual de chunks para esta versión.
  const { data: existingRows, error: existingError } = await kb(admin)
    .from(KB_TABLES.chunks)
    .select('content_hash, embedding_model')
    .eq('article_version_id', versionId)

  if (existingError) {
    throw new Error(existingError.message || 'No se pudieron leer los chunks existentes')
  }

  const existingHashes = new Set((existingRows ?? []).map((row) => row.content_hash as string))
  const desiredHashes = new Set(desired.map((chunk) => chunk.hash))
  const embeddingModelChanged = (existingRows ?? []).some(
    (row) => row.embedding_model !== config.model,
  )

  const toInsert = embeddingModelChanged
    ? desired
    : desired.filter((chunk) => !existingHashes.has(chunk.hash))
  const staleHashes = [...existingHashes].filter((hash) => !desiredHashes.has(hash))

  if (toInsert.length === 0 && staleHashes.length === 0) {
    await updateVersionMetadata(admin, versionId, versionHash, desired.length, config.model)
    return {
      contentHash: versionHash,
      model: config.model,
      totalChunks: desired.length,
      inserted: 0,
      deleted: 0,
      skipped: desired.length,
      alreadyUpToDate: true,
    }
  }

  let inserted = 0
  if (toInsert.length > 0) {
    const embeddings = await embedTexts(
      toInsert.map((chunk) => chunk.content),
      config,
    )

    const payload = toInsert.map((chunk, i) => ({
      article_id: articleId,
      article_version_id: versionId,
      chunk_index: chunk.index,
      content: chunk.content,
      content_hash: chunk.hash,
      token_count: estimateTokens(chunk.content),
      embedding: embeddings[i],
      embedding_model: config.model,
    }))

    const { error: insertError } = await kb(admin)
      .from(KB_TABLES.chunks)
      .upsert(payload, { onConflict: 'article_version_id,content_hash' })

    if (insertError) {
      throw new Error(insertError.message || 'No se pudieron insertar los chunks')
    }
    inserted = payload.length
  }

  let deleted = 0
  if (staleHashes.length > 0) {
    const { error: deleteError } = await kb(admin)
      .from(KB_TABLES.chunks)
      .delete()
      .eq('article_version_id', versionId)
      .in('content_hash', staleHashes)

    if (deleteError) {
      throw new Error(deleteError.message || 'No se pudieron eliminar los chunks obsoletos')
    }
    deleted = staleHashes.length
  }

  await updateVersionMetadata(admin, versionId, versionHash, desired.length, config.model)

  return {
    contentHash: versionHash,
    model: config.model,
    totalChunks: desired.length,
    inserted,
    deleted,
    skipped: desired.length - inserted,
    alreadyUpToDate: false,
  }
}

const updateVersionMetadata = async (
  admin: SupabaseClient,
  versionId: string,
  hash: string,
  chunkCount: number,
  model: string,
): Promise<void> => {
  const { error } = await kb(admin)
    .from(KB_TABLES.versions)
    .update({
      content_hash: hash,
      chunk_count: chunkCount,
      embedding_model: model,
      updated_at: new Date().toISOString(),
    })
    .eq('id', versionId)

  if (error) {
    throw new Error(error.message || 'No se pudo actualizar la metadata de la versión')
  }
}
