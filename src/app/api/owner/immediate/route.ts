import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { extractCoords } from '@/lib/geo'

export const dynamic = 'force-dynamic'

// Helper function to calculate distance using Haversine formula (in km)
function calculateHaversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371 // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const admin = createAdminClient()

  // Verify user profile role to ensure they are a pet_owner
  const { data: profile } = await admin
    .from('profiles')
    .select('id, role, full_name, location')
    .eq('user_id', user.id)
    .single()

  if (!profile) {
    return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })
  }

  if (profile.role !== 'pet_owner') {
    return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
  }

  let body: { lat?: unknown; lng?: unknown; maxDistance?: unknown; global?: boolean }
  try {
    body = await req.json().catch(() => ({})) as { lat?: unknown; lng?: unknown; maxDistance?: unknown; global?: boolean }
  } catch {
    return NextResponse.json({ error: 'Payload JSON inválido' }, { status: 400 })
  }

  const { lat, lng, maxDistance, global } = body

  const userLat = lat !== undefined ? Number(lat) : NaN
  const userLng = lng !== undefined ? Number(lng) : NaN

  if (!global && (isNaN(userLat) || isNaN(userLng))) {
    return NextResponse.json({ error: 'Coordenadas inválidas o faltantes' }, { status: 400 })
  }

  // --- VPN / TRAVEL CHECK (Compare user GPS with their base profile location) ---
  let isOutOfZone = false
  const baseCoords = profile.location ? extractCoords(profile.location) : null

  if (!isNaN(userLat) && !isNaN(userLng) && baseCoords) {
    const distance = calculateHaversineDistance(userLat, userLng, baseCoords.lat, baseCoords.lng)
    if (distance > 100) {
      isOutOfZone = true
    }
  }

  // --- QUERY AVAILABLE VETS ---
  let clinicsData: any[] = []

  if (global) {
    // Global bypass: query all available veterinarians in the platform
    const { data: vets, error: vetsError } = await admin
      .from('profiles')
      .select('id, user_id, full_name, role')
      .eq('is_available', true)
      .in('role', ['veterinarian'])

    if (vetsError) {
      console.error('[immediate-global] query error:', vetsError.message)
      return NextResponse.json({ error: 'Error al consultar veterinarios disponibles' }, { status: 500 })
    }

    clinicsData = (vets ?? []).map(p => ({
      vet_id: p.id,
      vet_name: p.full_name,
      vet_slug: p.id,
      distance: 0,
    }))
  } else {
    // Spatial PostGIS Query using search_vets_proximity RPC
    const maxDist = maxDistance !== undefined ? Number(maxDistance) : 50000 // search_vets_proximity takes km
    const searchDist = (isNaN(maxDist) ? 50000 : maxDist) / 1000 // Convert meters to km

    const { data, error } = await admin.rpc('search_vets_proximity', {
      user_lat: userLat,
      user_long: userLng,
      search_q: '',
      max_distance_km: searchDist,
    })

    if (error) {
      console.warn('[immediate-spatial] rpc error, using fallback query:', error.message)
      const { data: fallbackVets } = await admin
        .from('profiles')
        .select('id, user_id, full_name, role, is_available')
        .eq('is_available', true)
        .in('role', ['veterinarian', 'vet_admin'])
      
      clinicsData = (fallbackVets ?? []).map((vet: any) => ({
        vet_id: vet.id,
        vet_name: vet.full_name,
        vet_slug: vet.id,
        distance: 0,
      }))
    } else {
      // Filter available vets and map them to UI structure
      clinicsData = (data ?? [])
        .filter((vet: any) => vet.is_available)
        .map((vet: any) => {
          const distanceMeters = vet.distance ? Number(vet.distance) * 1000 : 0
          return {
            vet_id: vet.id,
            vet_name: vet.full_name,
            vet_slug: vet.id,
            distance: distanceMeters,
          }
        })
    }
  }

  // Inject high priority notifications to found veterinarians (with Redis rate limit per owner)
  if (clinicsData && clinicsData.length > 0) {
    const { checkRateLimit } = await import('@/lib/redis')
    const rl = await checkRateLimit({
      email: `immediate_alert:${profile.id}`,
      maxRequests: 2,
      windowSeconds: 300,
    })

    if (!rl.blocked) {
      const uniqueVets = Array.from(new Map(
        clinicsData.map((item: any) => [item.vet_id, item])
      ).values())

      const inserts = uniqueVets.map((v: any) => ({
        recipient_id: v.vet_id,
        sender_id: profile.id,
        type: 'immediate_alert',
        title: 'ALERTA DE EMERGENCIA',
        body: `El tutor ${profile.full_name ?? ''} ha emitido una alerta de emergencia desde su ubicación.`,
        action_url: `/vet/appointments/pending`,
        metadata: {
          lat: isNaN(userLat) ? null : userLat,
          lng: isNaN(userLng) ? null : userLng,
          is_out_of_zone: isOutOfZone,
        }
      }))

      await admin.from('notifications').insert(inserts)
    }
  }

  return NextResponse.json({
    clinics: clinicsData,
    isOutOfZone,
  })
}
