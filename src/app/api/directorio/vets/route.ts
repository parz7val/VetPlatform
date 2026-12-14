import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getClientIp } from '@/lib/ip'
import { extractCoords } from '@/lib/geo'
import { checkRateLimit } from '@/lib/redis'
import {

  generateDirectoryCacheKey,
  getCachedVetDirectory,
  setCachedVetDirectory,
} from '@/lib/cache/vetDirectoryCache'

export const dynamic = 'force-dynamic'

function getDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371e3
  const phi1 = lat1 * Math.PI / 180
  const phi2 = lat2 * Math.PI / 180
  const deltaPhi = (lat2 - lat1) * Math.PI / 180
  const deltaLambda = (lon2 - lon1) * Math.PI / 180

  const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
            Math.cos(phi1) * Math.cos(phi2) *
            Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))

  return R * c
}

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const ip = getClientIp(req)
    const rateCheck = await checkRateLimit({
      ip,
      email: `directorio_search:${ip}`,
      maxRequests: 60,
      windowSeconds: 60,
    })

    if (rateCheck.blocked) {
      return NextResponse.json({ error: 'Límite de consultas excedido' }, { status: 429 })
    }

    const url = req.nextUrl
    const search = url.searchParams.get('search') ?? url.searchParams.get('q') ?? ''
    const latParam = url.searchParams.get('lat')
    const lngParam = url.searchParams.get('lng')
    const sortBy = url.searchParams.get('sortBy')

    let lat: number | null = null
    let lng: number | null = null

    if (sortBy !== 'rating' && latParam && lngParam) {
      const parsedLat = parseFloat(latParam)
      const parsedLng = parseFloat(lngParam)
      if (
        Number.isFinite(parsedLat) && parsedLat >= -90 && parsedLat <= 90 &&
        Number.isFinite(parsedLng) && parsedLng >= -180 && parsedLng <= 180
      ) {
        lat = parsedLat
        lng = parsedLng
      }
    }

    const radiusParam = url.searchParams.get('radius')
    let radius = 300.0 // search_vets_proximity RPC takes max_distance_km
    if (radiusParam) {
      const parsedRadius = parseFloat(radiusParam)
      if (Number.isFinite(parsedRadius) && parsedRadius > 0) {
        radius = parsedRadius
      }
    }

    const cacheKey = generateDirectoryCacheKey(lat, lng, radius, search)
    const cachedResponse = await getCachedVetDirectory<any>(cacheKey)
    if (cachedResponse) {
      return NextResponse.json(cachedResponse, {
        headers: {
          'X-Cache': 'HIT',
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=30',
        },
      })
    }

    // Concurrent execution using Promise.all
    const [vetsResult, servicesResult] = await Promise.all([
      supabase.rpc('search_vets_proximity', {
        user_lat: lat,
        user_long: lng,
        search_q: search,
        max_distance_km: radius,
      }, {
        signal: AbortSignal.timeout(1200),
      } as any),
      supabase
        .from('medical_services')
        .select('id, name, description, price, duration_minutes, modality, location_lat, location_lng, location_address, vet_id, profiles(full_name, avatar_url)')
        .eq('is_active', true)
        .not('location_lat', 'is', null)
        .not('location_lng', 'is', null)
    ])

    let approvedVetsData: any[] = []

    if (vetsResult.error) {
      console.warn('[directorio-vets] search_vets_proximity RPC error, using fallback query:', vetsResult.error.message)
      const admin = createAdminClient()
      let query = admin
        .from('profiles')
        .select('id, user_id, full_name, avatar_url, email, role, specialty, is_available, review_status, location')
        .in('role', ['veterinarian', 'vet_admin'])
        .eq('review_status', 'approved')

      if (search) {
        query = query.ilike('full_name', `%${search}%`)
      }

      const { data: fallbackVets, error: fallbackErr } = await query
      if (fallbackErr) {
        console.error('[directorio-vets] fallback query error:', fallbackErr)
        return NextResponse.json({ error: fallbackErr.message }, { status: 500 })
      }

      const list = fallbackVets ?? []
      approvedVetsData = list.map((vet: any) => {
        const coords = extractCoords(vet.location)
        let distance: number | undefined = undefined
        if (lat !== null && lng !== null && coords) {
          const distMeters = getDistanceMeters(lat, lng, coords.lat, coords.lng)
          distance = distMeters / 1000
        }
        const obfuscatedCoords = coords
          ? {
              lat: Math.round(coords.lat * 100) / 100,
              lng: Math.round(coords.lng * 100) / 100,
            }
          : null
        return {
          ...vet,
          location: obfuscatedCoords,
          distance
        }
      }).filter((vet: any) => {
        if (lat !== null && lng !== null && typeof radius === 'number' && radius > 0) {
          if (vet.distance !== undefined && vet.distance > radius) {
            return false
          }
        }
        return true
      })
    } else {
      // ── Filtro de seguridad: solo veterinarios con review_status = 'approved' ──────────
      // El RPC search_vets_proximity no filtra por review_status internamente.
      // Sin este filtro, vets con registro incompleto (draft/pending) serían visibles
      // públicamente antes de ser verificados por el equipo de soporte.
      const allRpcIds = (vetsResult.data ?? []).map((v: any) => v.user_id ?? v.id)
      let approvedUserIds = new Set<string>()

      if (allRpcIds.length > 0) {
        const admin = createAdminClient()
        const { data: approvedProfiles } = await admin
          .from('profiles')
          .select('user_id')
          .eq('review_status', 'approved')
          .in('user_id', allRpcIds)

        approvedUserIds = new Set((approvedProfiles ?? []).map((p: any) => p.user_id))
      }

      approvedVetsData = (vetsResult.data ?? []).filter(
        (v: any) => approvedUserIds.has(v.user_id ?? v.id)
      )
    }
    // ───────────────────────────────────────────────────────────────────
    const vetIds = approvedVetsData.map((v: any) => v.id)
    const ratingsMap = new Map<string, { sum: number; count: number }>()

    if (vetIds.length > 0) {
      const admin = createAdminClient()
      const [{ data: completedAppts }, { data: allOwnerRatings }] = await Promise.all([
        admin.from('appointments').select('id, vet_id').eq('status', 'completed').in('vet_id', vetIds),
        admin.from('appointment_ratings').select('appointment_id, rating').eq('rated_by', 'owner'),
      ])

      if (completedAppts && allOwnerRatings) {
        const ratingByAppt = new Map(allOwnerRatings.map(r => [r.appointment_id, r.rating]))
        for (const appt of completedAppts) {
          if (!appt.vet_id) continue
          const ratingVal = ratingByAppt.get(appt.id)
          if (typeof ratingVal === 'number') {
            if (!ratingsMap.has(appt.vet_id)) {
              ratingsMap.set(appt.vet_id, { sum: 0, count: 0 })
            }
            const stats = ratingsMap.get(appt.vet_id)!
            stats.sum += ratingVal
            stats.count += 1
          }
        }
      }
    }

    const mappedVets = approvedVetsData.map((vet: any) => {
      const isLive = vet.is_live ?? vet.location?.is_live ?? false
      const latVal = vet.location?.lat
      const lngVal = vet.location?.lng

      const rStats = ratingsMap.get(vet.id)
      const avg = rStats && rStats.count > 0 ? rStats.sum / rStats.count : 0.0
      const count = rStats ? rStats.count : 0

      return {
        id: vet.id,
        user_id: vet.user_id,
        full_name: vet.full_name,
        avatar_url: vet.avatar_url,
        email: vet.email,
        role: vet.role,
        is_live: isLive,
        is_available: vet.is_available ?? false,
        location: latVal && lngVal ? { lat: latVal, lng: lngVal } : null,
        clinics: vet.specialty || 'Medicina General',
        clinic: null,
        rating: {
          average: avg,
          count: count,
        },
        distance: vet.distance ?? undefined,
      }
    })

    const mappedServices = (servicesResult.data ?? []).map((s: any) => {
      let distance: number | undefined = undefined
      if (lat !== null && lng !== null && s.location_lat !== null && s.location_lng !== null) {
        distance = getDistanceMeters(lat, lng, s.location_lat, s.location_lng)
      }
      return {
        id: s.id,
        name: s.name,
        description: s.description,
        price: Number(s.price),
        duration_minutes: s.duration_minutes,
        modality: s.modality,
        location: {
          lat: s.location_lat,
          lng: s.location_lng,
          address: s.location_address
        },
        vet_id: s.vet_id,
        vet_name: s.profiles?.full_name || 'Veterinario',
        vet_avatar_url: s.profiles?.avatar_url || null,
        distance
      }
    })

    const responsePayload = {
      data: mappedVets,
      services: mappedServices,
      externalPlaces: [],
    }

    await setCachedVetDirectory(cacheKey, responsePayload, 60)

    return NextResponse.json(responsePayload, {
      headers: {
        'X-Cache': 'MISS',
        'Cache-Control': 'no-store, max-age=0, must-revalidate',
      }
    })
  } catch (err: any) {
    console.error('[directorio-vets] unhandled error:', err)
    return NextResponse.json({ error: err.message ?? 'Error interno del servidor' }, { status: 500 })
  }
}

