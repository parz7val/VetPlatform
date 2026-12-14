import { NextRequest, NextResponse } from 'next/server'
import { requireSuperadmin } from '@/lib/knowledge/guard'
import { kb, describeDbError } from '@/lib/knowledge/kb-data'
import { KB_TABLES } from '@/lib/knowledge/constants'
import { createVersionSchema, firstZodError } from '@/lib/knowledge/schema'

export const dynamic = 'force-dynamic'

type RouteParams = { params: Promise<{ id: string }> }

/**
 * POST /api/admin/knowledge/:id/versions — crea una nueva versión draft.
 * Solo se permite un draft abierto a la vez por artículo.
 */
export async function POST(req: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  const guard = await requireSuperadmin()
  if (!guard.ok) return guard.response
  const { admin, userId } = guard.ctx
  const { id } = await params

  const body = await req.json().catch(() => null)
  const parsed = createVersionSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 })
  }

  const { data: article, error: articleError } = await kb(admin)
    .from(KB_TABLES.articles)
    .select('id')
    .eq('id', id)
    .maybeSingle()
  if (articleError) {
    console.error('[KnowledgeAdmin] Error al consultar el artículo antes de crear versión:', articleError.message)
    return NextResponse.json({ error: describeDbError(articleError) }, { status: 500 })
  }
  if (!article) return NextResponse.json({ error: 'Artículo no encontrado' }, { status: 404 })

  const { data: existingDraft, error: draftError } = await kb(admin)
    .from(KB_TABLES.versions)
    .select('id')
    .eq('article_id', id)
    .eq('status', 'draft')
    .maybeSingle()
  if (draftError) {
    console.error('[KnowledgeAdmin] Error al consultar borradores abiertos:', draftError.message)
    return NextResponse.json({ error: describeDbError(draftError) }, { status: 500 })
  }
  if (existingDraft) {
    return NextResponse.json(
      { error: 'Ya existe un borrador abierto para este artículo', versionId: existingDraft.id },
      { status: 409 },
    )
  }

  const { data: last, error: lastError } = await kb(admin)
    .from(KB_TABLES.versions)
    .select('version')
    .eq('article_id', id)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (lastError) {
    console.error('[KnowledgeAdmin] Error al consultar la última versión:', lastError.message)
    return NextResponse.json({ error: describeDbError(lastError) }, { status: 500 })
  }

  const nextVersion = (last?.version ?? 0) + 1
  const now = new Date().toISOString()

  const { data: version, error } = await kb(admin)
    .from(KB_TABLES.versions)
    .insert({
      article_id: id,
      version: nextVersion,
      status: 'draft',
      title: parsed.data.title,
      content: parsed.data.content,
      summary: parsed.data.summary || null,
      source_url: parsed.data.source_url || null,
      created_by: userId,
      created_at: now,
      updated_at: now,
    })
    .select('id, article_id, version, status, title, summary, source_url, created_at, updated_at')
    .single()

  if (error || !version) {
    if (error) console.error('[KnowledgeAdmin] Error al crear la versión:', error.message)
    return NextResponse.json({ error: describeDbError(error) }, { status: 400 })
  }

  return NextResponse.json({ version }, { status: 201 })
}
