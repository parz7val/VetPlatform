import { NextRequest, NextResponse } from 'next/server'
import { processOutboxEvents } from '@/services/outbox'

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
    const cronSecret = process.env.CRON_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY

    // Validación de seguridad para llamadas de cron externo o workers
    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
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
