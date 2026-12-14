import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import crypto from 'crypto'

export const dynamic = 'force-dynamic'

/**
 * POST /api/admin/cleanup-drafts
 *
 * Endpoint de administración / orquestador cron para ejecutar la limpieza
 * de borradores atascados en `generating` cuyo último heartbeat (`updated_at`)
 * supere los 10 minutos.
 *
 * Autenticación: Requiere la cabecera `Authorization: Bearer <CRON_SECRET>`
 * o una sesión activa con rol `superadmin`.
 */
export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization')
    const cronSecret = process.env.CRON_SECRET

    let isAuthorized = false

    if (cronSecret && authHeader) {
      const expectedAuth = `Bearer ${cronSecret}`
      const headerBuffer = Buffer.from(authHeader)
      const expectedBuffer = Buffer.from(expectedAuth)
      
      if (
        headerBuffer.length === expectedBuffer.length &&
        crypto.timingSafeEqual(headerBuffer, expectedBuffer)
      ) {
        isAuthorized = true
      }
    }

    if (!isAuthorized) {
      // Verificar si el usuario que llama tiene rol superadmin
      const { createClient } = await import('@/lib/supabase/server')
      const supabase = await createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const admin = createAdminClient()
        const { data: profile } = await admin.from('profiles').select('role').eq('user_id', user.id).single()
        if (profile?.role === 'superadmin') {
          isAuthorized = true
        }
      }
    }

    if (!isAuthorized) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const admin = createAdminClient()

    // Invocar la función SQL segura que usa updated_at (heartbeat)
    const { data, error } = await admin.rpc('cleanup_stuck_consultation_drafts')

    if (error) {
      // Fallback manual en código por si la RPC no existe aún
      const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString()
      const { data: fallbackData, error: fallbackErr } = await admin
        .from('consultation_drafts')
        .update({ status: 'failed', updated_at: new Date().toISOString() })
        .eq('status', 'generating')
        .lt('updated_at', tenMinutesAgo)
        .select('appointment_id')

      if (fallbackErr) {
        console.error('[Cleanup Drafts] Fallback query error:', fallbackErr.message)
        return NextResponse.json({ error: 'Internal server error during fallback cleanup' }, { status: 500 })
      }

      return NextResponse.json({
        ok: true,
        cleaned: fallbackData?.length ?? 0,
        mode: 'fallback_query'
      })
    }

    return NextResponse.json({
      ok: true,
      cleaned: data,
      mode: 'rpc_heartbeat'
    })
  } catch (err: unknown) {
    console.error('[Cleanup Drafts] Internal error:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
