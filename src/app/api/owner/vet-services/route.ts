import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getActiveCachedVetServices } from '@/lib/cache/servicesCatalogCache'
import type { MedicalService } from '@/services/vet/services.utils'


export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const { searchParams } = req.nextUrl
    const vetId = searchParams.get('vetId')
    if (!vetId) {
      return NextResponse.json({ error: 'vetId es requerido' }, { status: 400 })
    }

    // Verificar que el veterinario existe y está aprobado por soporte
    const { data: vetProfile, error: vetErr } = await supabase
      .from('profiles')
      .select('id, role, review_status')
      .eq('id', vetId)
      .single()

    if (vetErr || !vetProfile) {
      return NextResponse.json({ error: 'Veterinario no encontrado' }, { status: 404 })
    }

    if (vetProfile.review_status !== 'approved' && vetProfile.role === 'veterinarian') {
      return NextResponse.json({ error: 'El veterinario no se encuentra habilitado para agendamiento público.' }, { status: 403 })
    }

    // Consultar servicios activos del veterinario (Caché Redis / Fallback DB) y sus horarios configurados
    const [services, { data: schedules }] = await Promise.all([
      getActiveCachedVetServices(vetId, async () => {
        const { data, error } = await supabase
          .from('medical_services')
          .select('id, name, description, price, duration_minutes, rest_minutes, modality, is_active, is_home_service, location_lat, location_lng, location_address, is_bundleable, available_regions, clinical_category, cancellation_policy')
          .eq('vet_id', vetId)
          .eq('is_active', true)
          .order('name')
        if (error) {
          console.error('[vet-services] Error en fallback DB:', error)
          return []
        }
        return (data as MedicalService[]) ?? []
      }),
      supabase
        .from('clinic_schedules')
        .select('allowed_service_ids')
        .eq('vet_profile_id', vetId)
        .eq('is_active', true)
    ])


    let finalServices = services ?? []
    const activeSchedules = schedules ?? []

    if (activeSchedules.length === 0) {
      // Si el veterinario no tiene ningún bloque de horario activo configurado, no puede ofrecer servicios para agendamiento
      finalServices = []
    } else {
      // Regla de Dominio:
      // Si el veterinario tiene al menos un bloque de horario activo SIN restricciones de servicio
      // (allowed_service_ids es null o vacío), todos los servicios activos del veterinario están permitidos.
      // Si TODOS los bloques activos tienen restricciones explícitas de servicios,
      // un servicio sólo se muestra si está incluido en al menos un bloque activo.
      const hasUnrestrictedBlock = activeSchedules.some(
        (s: any) => !s.allowed_service_ids || !Array.isArray(s.allowed_service_ids) || s.allowed_service_ids.length === 0
      )

      if (!hasUnrestrictedBlock) {
        const allowedSet = new Set<string>()
        for (const s of activeSchedules) {
          if (Array.isArray(s.allowed_service_ids)) {
            for (const id of s.allowed_service_ids) {
              allowedSet.add(id)
            }
          }
        }
        finalServices = finalServices.filter(s => allowedSet.has(s.id))
      }
    }

    return NextResponse.json({ services: finalServices })
  } catch (err: any) {
    console.error('[vet-services] error inesperado:', err)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}
