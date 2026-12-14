import { extractCoords } from '@/lib/geo'
import { invalidateVetServicesCache } from '@/lib/cache/servicesCatalogCache'
import { medicalServiceSchema } from './types'
import { authenticateVet } from './billing-helpers'

/**
 * Crear o actualizar un servicio del Catálogo clínico del veterinario.
 * Aplica control IDOR: verifica propiedad antes de actualizar.
 */
export async function upsertMedicalService(data: unknown) {
  try {
    const { vetId, admin, profileLocation } = await authenticateVet()

    const parsed = medicalServiceSchema.safeParse(data)
    if (!parsed.success) {
      console.warn('[upsertMedicalService] Zod validation failed:', parsed.error.issues)
      return { success: false, error: parsed.error.issues[0]?.message || 'Datos de entrada inválidos' }
    }
    const validated = parsed.data

    if (typeof validated.price !== 'number' || !Number.isFinite(validated.price)) {
      return { success: false, error: 'Precio inválido o corrupto' }
    }

    // Verificar propiedad antes de actualizar (Anti-IDOR)
    if (validated.id) {
      const { data: existing, error: findError } = await admin
        .from('medical_services')
        .select('id, vet_id')
        .eq('id', validated.id)
        .maybeSingle()

      if (findError || !existing) return { success: false, error: 'Servicio clínico no encontrado' }
      if (existing.vet_id !== vetId) return { success: false, error: 'Acceso denegado: el servicio pertenece a otro veterinario' }
    }

    let lat = validated.location_lat
    let lng = validated.location_lng

    if (!validated.is_home_service && (lat == null || lng == null)) {
      const coords = profileLocation ? extractCoords(profileLocation) : null
      if (coords?.lat != null && coords?.lng != null) {
        lat = coords.lat
        lng = coords.lng
      }
    }

    const serviceData = {
      vet_id: vetId,
      name: validated.name,
      description: validated.description || null,
      price: validated.price,
      duration_minutes: validated.duration_minutes,
      rest_minutes: validated.rest_minutes,
      is_emergency: validated.is_emergency,
      modality: validated.modality,
      is_active: validated.is_active,
      is_home_service: validated.is_home_service,
      location_lat: validated.is_home_service ? null : (lat ?? null),
      location_lng: validated.is_home_service ? null : (lng ?? null),
      location_address: validated.is_home_service ? null : (validated.location_address ?? null),
      is_bundleable: validated.is_bundleable,
      available_regions: validated.available_regions ?? [],
      cancellation_policy: validated.cancellation_policy,
      updated_at: new Date().toISOString(),
    }

    let record
    if (validated.id) {
      const { data: updated, error: updateErr } = await admin
        .from('medical_services')
        .update(serviceData)
        .eq('id', validated.id)
        .select()
        .single()
      if (updateErr) throw updateErr
      record = updated
    } else {
      const { data: inserted, error: insertErr } = await admin
        .from('medical_services')
        .insert(serviceData)
        .select()
        .single()
      if (insertErr) throw insertErr
      record = inserted
    }

    // Invalidar caché Redis del veterinario tras crear o actualizar un servicio clínico
    await invalidateVetServicesCache(vetId)

    return { success: true, data: record }
  } catch (err: any) {
    console.error('[upsertMedicalService] Error:', err)
    return { success: false, error: err.message || 'Error interno del servidor' }
  }
}
