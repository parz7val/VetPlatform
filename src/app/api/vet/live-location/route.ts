import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }

    // Zero-query role verification from JWT app_metadata
    let role = user.app_metadata?.role
    if (role !== 'veterinarian') {
      // Fallback a base de datos en caso de que el JWT esté obsoleto o falte el rol
      const { createAdminClient } = await import('@/lib/supabase/admin')
      const admin = createAdminClient()
      const { data: profile } = await admin.from('profiles').select('role').eq('user_id', user.id).single()
      role = profile?.role
      
      if (role !== 'veterinarian') {
        return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
      }
    }

    const body = await req.json().catch(() => ({}))
    const { lat, lng, is_active } = body

    // Validate inputs defensively (finite numbers & geographic limits)
    if (
      typeof lat !== 'number' ||
      !Number.isFinite(lat) ||
      lat < -90 ||
      lat > 90 ||
      typeof lng !== 'number' ||
      !Number.isFinite(lng) ||
      lng < -180 ||
      lng > 180 ||
      typeof is_active !== 'boolean'
    ) {
      return NextResponse.json({ error: 'Datos de geolocalización inválidos' }, { status: 400 })
    }

    // Atomic native UPSERT via database RPC
    const { error } = await supabase.rpc('update_vet_live_location', {
      user_lat: lat,
      user_long: lng,
      is_active_val: is_active,
    })

    if (error) {
      console.error('[live-location-ping] RPC error:', error)
      const isPostgisError = error.message?.includes('geography') || error.code === '42704'
      const friendlyError = isPostgisError
        ? 'La extensión de geolocalización (PostGIS) no está habilitada en la base de datos.'
        : error.message
      return NextResponse.json({ error: friendlyError }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error('[live-location-ping] unhandled error:', err)
    return NextResponse.json({ error: err.message ?? 'Error interno del servidor' }, { status: 500 })
  }
}
