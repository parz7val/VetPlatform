import { NextRequest, NextResponse } from 'next/server'
import { requireSuperadmin } from '@/lib/knowledge/guard'
import { kb, describeDbError } from '@/lib/knowledge/kb-data'
import { KB_TABLES, KB_RPCS } from '@/lib/knowledge/constants'
import { ingestOptionsSchema, firstZodError } from '@/lib/knowledge/schema'
import { ingestVersion } from '@/lib/knowledge/ingest'

export const dynamic = 'force-dynamic'

type RouteParams = { params: Promise<{ id: string; versionId: string }> }

/**
 * POST /api/admin/knowledge/:id/versions/:versionId/publish
 *
 * Ingiere la versión (normaliza → trocea → embeddings idempotentes) y, solo si
 * la ingesta tiene éxito, la publica mediante la RPC SQL del esquema `kb`. De
 * este modo nunca se publica contenido sin sus embeddings listos.
 */
export async function POST(req: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  const guard = await requireSuperadmin()
  if (!guard.ok) return guard.response
  const { admin, userId } = guard.ctx
  const { id, versionId } = await params

  const body = await req.json().catch(() => ({}))
  const parsedOptions = ingestOptionsSchema.safeParse(body?.options ?? undefined)
  if (!parsedOptions.success) {
    return NextResponse.json({ error: firstZodError(parsedOptions.error) }, { status: 400 })
  }

  const { data: version, error: versionError } = await kb(admin)
    .from(KB_TABLES.versions)
    .select('id, article_id, status, content')
    .eq('id', versionId)
    .eq('article_id', id)
    .maybeSingle()

  if (versionError) return NextResponse.json({ error: describeDbError(versionError) }, { status: 500 })
  if (!version) return NextResponse.json({ error: 'Versión no encontrada' }, { status: 404 })
  if (version.status !== 'draft') {
    return NextResponse.json({ error: 'Solo se pueden publicar versiones en borrador' }, { status: 409 })
  }

  let ingestResult
  try {
    ingestResult = await ingestVersion(admin, {
      articleId: id,
      versionId,
      content: version.content,
      options: parsedOptions.data,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error durante la ingesta'
    return NextResponse.json({ error: message }, { status: 400 })
  }

  const { data: rpcResult, error: rpcError } = await admin.rpc(KB_RPCS.publishVersion, {
    p_article_id: id,
    p_version_id: versionId,
    p_actor: userId,
  })

  if (rpcError) {
    const status = rpcError.code === 'PGRST202' ? 500 : 400
    return NextResponse.json({ error: describeDbError(rpcError) }, { status })
  }

  return NextResponse.json({ ok: true, ingest: ingestResult, result: rpcResult ?? null })
}
