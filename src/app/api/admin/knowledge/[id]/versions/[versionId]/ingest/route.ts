import { NextRequest, NextResponse } from 'next/server'
import { requireSuperadmin } from '@/lib/knowledge/guard'
import { kb, describeDbError } from '@/lib/knowledge/kb-data'
import { KB_TABLES } from '@/lib/knowledge/constants'
import { ingestOptionsSchema, firstZodError } from '@/lib/knowledge/schema'
import { ingestVersion } from '@/lib/knowledge/ingest'

export const dynamic = 'force-dynamic'

type RouteParams = { params: Promise<{ id: string; versionId: string }> }

/**
 * POST /api/admin/knowledge/:id/versions/:versionId/ingest
 *
 * Ejecuta la ingesta idempotente de una versión sin publicarla. Útil para
 * re-embeber un borrador tras editarlo o para verificar el troceado.
 */
export async function POST(req: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  const guard = await requireSuperadmin()
  if (!guard.ok) return guard.response
  const { admin } = guard.ctx
  const { id, versionId } = await params

  const body = await req.json().catch(() => ({}))
  const parsedOptions = ingestOptionsSchema.safeParse(body?.options ?? undefined)
  if (!parsedOptions.success) {
    return NextResponse.json({ error: firstZodError(parsedOptions.error) }, { status: 400 })
  }

  const { data: version, error: versionError } = await kb(admin)
    .from(KB_TABLES.versions)
    .select('id, article_id, content')
    .eq('id', versionId)
    .eq('article_id', id)
    .maybeSingle()

  if (versionError) return NextResponse.json({ error: describeDbError(versionError) }, { status: 500 })
  if (!version) return NextResponse.json({ error: 'Versión no encontrada' }, { status: 404 })

  try {
    const result = await ingestVersion(admin, {
      articleId: id,
      versionId,
      content: version.content,
      options: parsedOptions.data,
    })
    return NextResponse.json({ ok: true, ingest: result })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error durante la ingesta'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
