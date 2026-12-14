import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isValidInternalSecret } from '@/lib/voice/auth'
import { generateQueryEmbedding } from '@/lib/voice/embeddings'
import {
  VOICE_RAG_MATCH_COUNT,
  VOICE_RAG_MATCH_THRESHOLD,
  getVoiceInternalSecret,
} from '@/lib/voice/config'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

interface RagRequestBody {
  query?: string
  limit?: number
  matchCount?: number
}

interface KnowledgeChunk {
  chunk_id?: string
  article_title?: string | null
  content?: string | null
  source_url?: string | null
  similarity?: number | null
}

const isValidHttpUrl = (value: string): boolean => {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

/**
 * POST /api/internal/voice/rag
 *
 * Endpoint interno consumido por el worker `owner-voice-agent`. El worker NO
 * tiene la service key de Supabase ni la clave de embeddings: se autentica con
 * VOICE_INTERNAL_SECRET y este endpoint hace el trabajo privilegiado:
 *   1. Genera el embedding de la consulta.
 *   2. Llama al RPC público kb_search (búsqueda híbrida sobre publicados).
 *
 * No persiste la consulta ni los resultados.
 */
export async function POST(req: NextRequest) {
  const authorization = req.headers.get('authorization')
  const provided =
    authorization?.startsWith('Bearer ')
      ? authorization.slice('Bearer '.length)
      : req.headers.get('x-voice-internal-secret')
  if (!isValidInternalSecret(provided, getVoiceInternalSecret())) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  let body: RagRequestBody
  try {
    body = (await req.json().catch(() => ({}))) as RagRequestBody
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }

  const query = body.query?.trim()
  if (!query || query.length > 2_000) {
    return NextResponse.json({ error: 'query_required' }, { status: 400 })
  }

  const requestedCount = body.limit ?? body.matchCount
  const matchCount =
    typeof requestedCount === 'number' && requestedCount > 0
      ? Math.min(Math.floor(requestedCount), 8)
      : VOICE_RAG_MATCH_COUNT
  try {
    const { embedding } = await generateQueryEmbedding(query)

    const admin = createAdminClient()
    const { data, error } = await admin.rpc('kb_search', {
      p_query_text: query,
      p_query_embedding: JSON.stringify(embedding),
      p_match_count: matchCount,
    })

    if (error) {
      console.error('[voice/rag] error en RPC kb_search:', error)
      return NextResponse.json({ error: 'search_failed' }, { status: 502 })
    }

    const rows = (data ?? []) as KnowledgeChunk[]
    const sources = rows
      .filter(
        (row) =>
          row.chunk_id &&
          row.article_title &&
          row.content &&
          (!row.source_url || isValidHttpUrl(row.source_url)) &&
          typeof row.similarity === 'number' &&
          row.similarity >= VOICE_RAG_MATCH_THRESHOLD,
      )
      .map((row) => {
        const source = {
          title: row.article_title!,
          excerpt: row.content!,
          ...(row.source_url ? { url: row.source_url } : {}),
        }
        return source
      })

    return NextResponse.json({ sources })
  } catch (err) {
    console.error('[voice/rag] error inesperado:', err)
    return NextResponse.json({ error: 'rag_error' }, { status: 500 })
  }
}
