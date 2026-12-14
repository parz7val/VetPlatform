import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(req: NextRequest) {
  return handleMaintenance(req)
}

export async function GET(req: NextRequest) {
  return handleMaintenance(req)
}

async function handleMaintenance(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization')
    const cronSecret = process.env.CRON_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY

    // Validación de seguridad para llamadas de cron externo
    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const admin = createAdminClient()
    const { data, error } = await admin.rpc('maintenance_purge_stale_data')

    if (error) {
      console.error('[cron/maintenance] Database purge RPC error:', error.message)
      return NextResponse.json(
        { error: 'Error durante la ejecución del mantenimiento', details: error.message },
        { status: 500 }
      )
    }

    return NextResponse.json({
      ok: true,
      message: 'Mantenimiento y purga ejecutados con éxito',
      result: data,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error desconocido'
    console.error('[cron/maintenance] Unhandled error:', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
