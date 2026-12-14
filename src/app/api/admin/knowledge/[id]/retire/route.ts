import { NextRequest, NextResponse } from 'next/server'
import { requireSuperadmin } from '@/lib/knowledge/guard'
import { describeDbError } from '@/lib/knowledge/kb-data'
import { KB_RPCS } from '@/lib/knowledge/constants'

export const dynamic = 'force-dynamic'

type RouteParams = { params: Promise<{ id: string }> }

/** POST /api/admin/knowledge/:id/retire — retira el artículo vía RPC SQL. */
export async function POST(_req: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  const guard = await requireSuperadmin()
  if (!guard.ok) return guard.response
  const { admin, userId } = guard.ctx
  const { id } = await params

  const { data, error } = await admin.rpc(KB_RPCS.retireArticle, {
    p_article_id: id,
    p_actor: userId,
  })

  if (error) {
    const status = error.code === 'PGRST202' ? 500 : 400
    return NextResponse.json({ error: describeDbError(error) }, { status })
  }

  return NextResponse.json({ ok: true, result: data ?? null })
}
