/**
 * kb-data — acceso tipado al esquema `kb` de Supabase.
 *
 * Todas las consultas pasan por `admin.schema('kb')` (service role). Se asume
 * que las tablas y RPCs existen en ese esquema (ver `constants.ts`).
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { KB_SCHEMA, KB_TABLES } from './constants'
import type { ArticleStatus, VersionStatus } from './constants'

export interface KbArticle {
  id: string
  slug: string
  title: string
  category: string
  status: ArticleStatus
  current_version_id: string | null
  created_at: string
  updated_at: string
  created_by: string | null
  updated_by: string | null
}

export interface KbArticleVersion {
  id: string
  article_id: string
  version: number
  status: VersionStatus
  title: string
  content: string
  summary: string | null
  source_url: string | null
  content_hash: string | null
  chunk_count: number | null
  embedding_model: string | null
  created_at: string
  updated_at: string
  created_by: string | null
  published_at: string | null
}

export interface KbChunkRow {
  version_id: string
  content_hash: string
}

/** Cliente Supabase acotado al esquema `kb`. */
// El tipo de `.schema()` en supabase-js es genérico sobre el esquema; usamos un
// alias laxo porque las tablas de `kb` no están en los tipos generados.
type KbClient = ReturnType<SupabaseClient['schema']>

export const kb = (admin: SupabaseClient): KbClient => admin.schema(KB_SCHEMA)

/**
 * Traduce errores de Postgres/PostgREST a mensajes claros para el usuario.
 * Nunca filtra detalles sensibles.
 */
export const describeDbError = (error: { code?: string; message?: string } | null): string => {
  if (!error) return 'Error de base de datos'
  const msg = error.message || ''
  
  if (msg.toLowerCase().includes('invalid schema') || msg.includes('schema "kb"') || msg.includes('schema kb')) {
    return 'El esquema "kb" no está expuesto en Supabase (API Settings -> Extra Schemas: agregar "kb") o falta ejecutar las migraciones SQL en Supabase.'
  }

  switch (error.code) {
    case '23505':
      return 'Ya existe un artículo con ese slug'
    case '23503':
      return 'Referencia inválida: el recurso relacionado no existe'
    case '42P01':
    case 'PGRST205':
    case 'PGRST106':
      return 'El esquema de la base de conocimiento (kb) no está disponible en la base de datos'
    case 'PGRST202':
      return 'La función SQL de publicación/retirada no está disponible'
    default:
      return error.message || 'Error de base de datos'
  }
}

export const KB_TABLE = KB_TABLES
