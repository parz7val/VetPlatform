import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { data: profile } = await supabase.from('profiles').select('role').eq('user_id', user.id).single()
  if (profile?.role !== 'superadmin') return NextResponse.json({ error: 'No autorizado' }, { status: 403 })

  const isConfigured = Boolean(process.env.STRIPE_SECRET_KEY)
  const currency = process.env.STRIPE_CURRENCY || process.env.NEXT_PUBLIC_PLATFORM_CURRENCY || 'EUR'

  return NextResponse.json({
    isConfigured,
    currency,
    mode: process.env.STRIPE_SECRET_KEY?.startsWith('sk_test_') ? 'test' : 'live'
  })
}

export async function POST() {
  // Por seguridad Zero-Trust, la modificación de secretos en caliente está deshabilitada.
  return NextResponse.json(
    { error: 'La modificación de variables de entorno mediante API está deshabilitada por motivos de seguridad. Configura los secretos en .env.local o en el gestor de secretos de producción.' },
    { status: 403 }
  )
}

