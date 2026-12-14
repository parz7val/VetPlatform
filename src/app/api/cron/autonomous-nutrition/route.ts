import { NextRequest, NextResponse } from 'next/server'
import { runAutonomousNutritionBatch } from '@/services/nutrition/autonomous-nutrition.service'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET(req: NextRequest) {
  // 1. Verificación fail-closed de CRON_SECRET
  const authHeader = req.headers.get('authorization')
  const cronSecret = process.env.CRON_SECRET
  const isSecretValid = Boolean(cronSecret && cronSecret.length >= 16 && authHeader === `Bearer ${cronSecret}`)

  // 2. Alternativa: sesión superadmin autenticada
  let isSuperadmin = false
  if (!isSecretValid) {
    try {
      const supabase = await createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const admin = createAdminClient()
        const { data: profile } = await admin
          .from('profiles')
          .select('role')
          .eq('user_id', user.id)
          .single()
        isSuperadmin = profile?.role === 'superadmin'
      }
    } catch {
      isSuperadmin = false
    }
  }

  if (!isSecretValid && !isSuperadmin) {
    return NextResponse.json({ error: 'No autorizado. Se requiere token CRON_SECRET o sesión superadmin.' }, { status: 401 })
  }

  try {
    const results = await runAutonomousNutritionBatch(25)
    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      ...results,
    })
  } catch (error: any) {
    console.error('[cron/autonomous-nutrition] Error:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
