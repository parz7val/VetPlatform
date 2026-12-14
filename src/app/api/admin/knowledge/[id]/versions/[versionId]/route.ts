import { NextRequest, NextResponse } from 'next/server'
import { requireSuperadmin } from '@/lib/knowledge/guard'
import { kb, describeDbError } from '@/lib/knowledge/kb-data'
import { KB_TABLES } from '@/lib/knowledge/constants'
import { updateVersionSchema, firstZodError } from '@/lib/knowledge/schema'
import { syncArticleTitleIfDraft } from '@/services/knowledge.service'
import type { VersionFull } from '@/types/knowledge'

export const dynamic = 'force-dynamic'

type RouteParams = { params: Promise<{ id: string; versionId: string }> }

export async function GET(_req: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  const guard = await requireSuperadmin()
  if (!guard.ok) return guard.response
  const { admin } = guard.ctx
  const { id, versionId } = await params

  const { data: version, error } = await kb(admin)
    .from(KB_TABLES.versions)
    .select('id, article_id, version, status, title, content, summary, source_url, content_hash, chunk_count, embedding_model, created_at, updated_at, published_at')
    .eq('id', versionId)
    .eq('article_id', id)
    .maybeSingle()

  if (error) {
    console.error('[KnowledgeVersion] Error al cargar la versión:', error.message)
    return NextResponse.json({ error: describeDbError(error) }, { status: 500 })
  }
  if (!version) return NextResponse.json({ error: 'Versión no encontrada' }, { status: 404 })

  return NextResponse.json({ version })
}

export async function PATCH(req: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  const guard = await requireSuperadmin()
  if (!guard.ok) return guard.response
  const { admin } = guard.ctx
  const { id, versionId } = await params

  const body = await req.json().catch(() => null)
  const parsed = updateVersionSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 })
  }

  const { data: current, error: currentError } = await kb(admin)
    .from(KB_TABLES.versions)
    .select('id, status')
    .eq('id', versionId)
    .eq('article_id', id)
    .maybeSingle()
  if (currentError) {
    console.error('[KnowledgeVersion] Error al consultar la versión antes de editar:', currentError.message)
    return NextResponse.json({ error: describeDbError(currentError) }, { status: 500 })
  }
  if (!current) return NextResponse.json({ error: 'Versión no encontrada' }, { status: 404 })
  if (current.status !== 'draft') {
    return NextResponse.json({ error: 'Solo se pueden editar versiones en borrador' }, { status: 409 })
  }

  const updatePayload: Partial<Pick<VersionFull, 'title' | 'content' | 'summary' | 'source_url'>> & {
    updated_at: string
  } = { updated_at: new Date().toISOString() }
  if (parsed.data.title !== undefined) updatePayload.title = parsed.data.title
  if (parsed.data.content !== undefined) updatePayload.content = parsed.data.content
  if (parsed.data.summary !== undefined) updatePayload.summary = parsed.data.summary || null
  if (parsed.data.source_url !== undefined) updatePayload.source_url = parsed.data.source_url || null

  const { data: version, error } = await kb(admin)
    .from(KB_TABLES.versions)
    .update(updatePayload)
    .eq('id', versionId)
    .eq('article_id', id)
    .select('id, article_id, version, status, title, content, summary, source_url, updated_at')
    .single()

  if (error) {
    console.error('[KnowledgeVersion] Error al actualizar la versión:', error.message)
    return NextResponse.json({ error: describeDbError(error) }, { status: 400 })
  }
  if (!version) return NextResponse.json({ error: 'Versión no encontrada tras la actualización' }, { status: 404 })

  if (parsed.data.title !== undefined) {
    await syncArticleTitleIfDraft(admin, id, parsed.data.title)
  }

  return NextResponse.json({ version })
}
