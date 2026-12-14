import type { ArticleStatus, VersionStatus } from '@/lib/knowledge/constants'

export interface ArticleListItem {
  id: string
  slug: string
  title: string
  category: string
  status: ArticleStatus
  current_version_id: string | null
  created_at: string
  updated_at: string
}

export interface VersionSummary {
  id: string
  article_id: string
  version: number
  status: VersionStatus
  title: string
  summary: string | null
  source_url: string | null
  content_hash: string | null
  chunk_count: number | null
  embedding_model: string | null
  created_at: string
  updated_at: string
  published_at: string | null
}

export interface VersionFull extends VersionSummary {
  content: string
}

export type { IngestResult } from '@/lib/knowledge/ingest'

export interface ArticleDetail {
  article: ArticleListItem
  versions: VersionSummary[]
}

export interface VersionForm {
  title: string
  content: string
  summary: string
  source_url: string
}

export interface ArticleCreateFormState {
  title: string
  slug: string
  category: string
  summary: string
  source_url: string
  content: string
}

export type ArticleStatusFilter = ArticleStatus | ''
