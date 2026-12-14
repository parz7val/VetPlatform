import { NextRequest, NextResponse } from 'next/server'
import { requireSuperadmin } from '@/lib/knowledge/guard'
import { kb, describeDbError } from '@/lib/knowledge/kb-data'
import { KB_TABLES } from '@/lib/knowledge/constants'
import { updateArticleMetaSchema, firstZodError } from '@/lib/knowledge/schema'
import { deleteDraftArticle } from '@/services/knowledge.service'

export const dynamic = 'force-dynamic'

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(_req: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  const guard = await requireSuperadmin()
  if (!guard.ok) return guard.response
  const { admin } = guard.ctx
  const { id } = await params

  const { data: article, error: articleError } = await kb(admin)
    .from(KB_TABLES.articles)
    .select('id, slug, title, category, status, current_version_id, created_at, updated_at')
    .eq('id', id)
    .maybeSingle()

  if (articleError) {
    console.error('[KnowledgeAdmin] Error al cargar el artículo:', articleError.message)
    return NextResponse.json({ error: describeDbError(articleError) }, { status: 500 })
  }
  if (!article) return NextResponse.json({ error: 'Artículo no encontrado' }, { status: 404 })

  const { data: versions, error: versionsError } = await kb(admin)
    .from(KB_TABLES.versions)
    .select('id, article_id, version, status, title, summary, source_url, content_hash, chunk_count, embedding_model, created_at, updated_at, published_at')
    .eq('article_id', id)
    .order('version', { ascending: false })

  if (versionsError) {
    console.error('[KnowledgeAdmin] Error al cargar las versiones:', versionsError.message)
    return NextResponse.json({ error: describeDbError(versionsError) }, { status: 500 })
  }

  return NextResponse.json({ article, versions: versions ?? [] })
}

export async function PATCH(req: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  const guard = await requireSuperadmin()
  if (!guard.ok) return guard.response
  const { admin, userId } = guard.ctx
  const { id } = await params

  const body = await req.json().catch(() => null)
  const parsed = updateArticleMetaSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 })
  }

  const { data: article, error } = await kb(admin)
    .from(KB_TABLES.articles)
    .update({ ...parsed.data, updated_by: userId, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id, slug, title, category, status, current_version_id, created_at, updated_at')
    .maybeSingle()

  if (error) {
    console.error('[KnowledgeAdmin] Error al actualizar el artículo:', error.message)
    return NextResponse.json({ error: describeDbError(error) }, { status: 400 })
  }
  if (!article) return NextResponse.json({ error: 'Artículo no encontrado' }, { status: 404 })

  return NextResponse.json({ article })
}

/**
 * DELETE /api/admin/knowledge/:id — elimina un artículo que nunca se publicó.
 * La regla de negocio (solo borradores, TOCTOU, cascadas) vive en
 * src/services/knowledge.service.ts.
 */
export async function DELETE(_req: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  const guard = await requireSuperadmin()
  if (!guard.ok) return guard.response
  const { admin } = guard.ctx
  const { id } = await params

  const result = await deleteDraftArticle(admin, id)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })

  return NextResponse.json({ ok: true })
}
