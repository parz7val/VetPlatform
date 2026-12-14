/**
 * Constantes compartidas del módulo de base de conocimiento (kb).
 *
 * Las tablas y RPCs viven en el esquema `kb` de Supabase y se acceden siempre
 * mediante `admin.schema(KB_SCHEMA)` (ver `kb-data.ts`).
 */

export const KB_SCHEMA = 'kb' as const

/** Tablas asumidas dentro del esquema `kb`. */
export const KB_TABLES = {
  articles: 'articles',
  versions: 'article_versions',
  chunks: 'chunks',
} as const

/** RPCs SQL expuestas de forma controlada en el esquema `public`. */
export const KB_RPCS = {
  /** Publica una versión draft de forma atómica y retira la anterior publicada. */
  publishVersion: 'kb_admin_publish_article',
  /** Retira un artículo (y su versión publicada actual). */
  retireArticle: 'kb_admin_retire_article',
} as const

export const ARTICLE_STATUSES = ['draft', 'published', 'retired'] as const
export type ArticleStatus = (typeof ARTICLE_STATUSES)[number]

export const VERSION_STATUSES = ['draft', 'published', 'retired'] as const
export type VersionStatus = (typeof VERSION_STATUSES)[number]

/** Categorías sugeridas (el campo admite texto libre validado por Zod). */
export const KB_CATEGORY_SUGGESTIONS = [
  'general',
  'salud',
  'nutrición',
  'comportamiento',
  'vacunas',
  'facturación',
  'plataforma',
] as const

/**
 * Parámetros deterministas de troceado (chunking). Cambiarlos altera los
 * content hashes y, por tanto, fuerza una re-ingesta de los chunks afectados.
 */
export const CHUNK_DEFAULTS = {
  maxChars: 1200,
  overlapChars: 150,
  minChars: 1,
} as const

export type StatusTone = 'draft' | 'published' | 'retired'
