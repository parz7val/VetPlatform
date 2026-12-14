import { NextRequest, NextResponse } from 'next/server'
import { processOutboxEvents } from '@/services/outbox'
import { isValidCronBearer } from '@/lib/security/cron-auth'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(req: NextRequest) {
  return handleOutboxDispatch(req)
}

export async function GET(req: NextRequest) {
  return handleOutboxDispatch(req)
}

async function handleOutboxDispatch(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization')

    // Fail-closed: only accept dedicated CRON_SECRET (never fallback to service_role)
    if (!isValidCronBearer(authHeader, process.env.CRON_SECRET)) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const searchParams = req.nextUrl.searchParams
    const limitParam = searchParams.get('limit')
    const limit = limitParam ? Math.min(Math.max(parseInt(limitParam, 10) || 25, 1), 100) : 25

    const summary = await processOutboxEvents({ limit })

    return NextResponse.json({
      ok: true,
      message: 'Despacho de eventos outbox completado',
      summary,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error desconocido'
    console.error('[cron/outbox] Unhandled error:', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
