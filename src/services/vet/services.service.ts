'use server'

/**
 * Medical Services Business Logic Service
 *
 * Encapsula la gestión del catálogo de servicios clínicos (consultas, cirugías, etc.),
 * validaciones de precio/duración, metadatos de color en agenda y mutaciones con Supabase RLS.
 */
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getUserAndProfile } from '@/lib/server-cache'
import {
  type MedicalService,
  validateMedicalServicePayload,
  inferClinicalCategory,
  isPresencialOnlyCategory
} from './services.utils'
import { getCachedVetServices, invalidateVetServicesCache } from '@/lib/cache/servicesCatalogCache'


/**
 * Consulta los servicios clínicos del veterinario autenticado usando el cliente autenticado (RLS)
 * o respaldo Admin si se requiere consulta explícita por targetVetId.
 */
export async function fetchVetMedicalServices(targetVetId?: string) {
  try {
    const { user, profile } = await getUserAndProfile()
    if (!user || !profile) return { success: false, error: 'No autorizado', services: [] }
    if (!['veterinarian', 'superadmin'].includes(profile.role ?? '')) {
      return { success: false, error: 'Acceso denegado', services: [] }
    }

    const vetId = targetVetId || profile.id

    const sanitizedServices = await getCachedVetServices(vetId, async () => {
      const supabase = (targetVetId && targetVetId !== profile.id)
        ? createAdminClient()
        : await createClient()

      const { data: services, error } = await supabase
        .from('medical_services')
        .select('*')
        .eq('vet_id', vetId)
        .order('created_at', { ascending: false })

      let rawServices: MedicalService[] = (services as MedicalService[]) || []

      if (error) {
        const admin = createAdminClient()
        const { data: fallbackServices, error: fallbackErr } = await admin
          .from('medical_services')
          .select('*')
          .eq('vet_id', vetId)
          .order('created_at', { ascending: false })
        if (fallbackErr) throw fallbackErr
        rawServices = (fallbackServices as MedicalService[]) || []
      }

      // Regla de Integridad BFF: Un servicio sin categoría clínica DEBE tener is_active = false.
      try {
        const admin = createAdminClient()
        await admin
          .from('medical_services')
          .update({ is_active: false })
          .is('clinical_category', null)
      } catch (dbErr) {
        console.warn('[fetchVetMedicalServices] Migration 139 pending or schema cache updating:', dbErr)
      }

      return rawServices.map(s => (!s.clinical_category ? { ...s, is_active: false } : s))
    })

    return { success: true, services: sanitizedServices }
  } catch (err: any) {
    console.error('[fetchVetMedicalServices] Error:', err)
    return { success: false, error: err.message || 'Error al obtener servicios', services: [] }
  }
}

/**
 * Crear o actualizar un servicio médico utilizando RLS autenticado con fallback Admin.
 */
export async function saveMedicalService(payload: Partial<MedicalService>) {
  try {
    const { user, profile } = await getUserAndProfile()
    if (!user || !profile) return { success: false, error: 'No autorizado' }
    if (!['veterinarian', 'superadmin'].includes(profile.role ?? '')) {
      return { success: false, error: 'Acceso denegado' }
    }

    const val = validateMedicalServicePayload(payload)
    if (!val.valid) return { success: false, error: val.error }

    const admin = createAdminClient()
    const servicePayload = {
      ...payload,
      vet_id: profile.id,
      updated_at: new Date().toISOString()
    }

    if (payload.id) {
      const { error: adminErr } = await admin
        .from('medical_services')
        .update(servicePayload)
        .eq('id', payload.id)
        .eq('vet_id', profile.id)
      if (adminErr) throw adminErr
    } else {
      const { error: adminErr } = await admin
        .from('medical_services')
        .insert({ ...servicePayload, is_active: true })
      if (adminErr) throw adminErr
    }

    // Invalidar catálogo en Redis tras mutación exitosa
    await invalidateVetServicesCache(profile.id)

    return { success: true }
  } catch (err: any) {
    console.error('[saveMedicalService] Error:', err)
    let msg = err.message || 'Error al guardar el servicio'
    if (msg.includes('clinical_category') && msg.includes('schema cache')) {
      msg = 'Falta aplicar la migración en Supabase: Ejecuta la migración 139 (20260101000196_139_add_clinical_category_to_medical_services.sql) en el Editor SQL de tu proyecto Supabase.'
    }
    return { success: false, error: msg }
  }
}

/**
 * Conmuta el estado de disponibilidad activa (is_active) de un servicio.
 */
export async function toggleServiceActiveStatus(serviceId: string, newActiveState: boolean) {
  try {
    const { user, profile } = await getUserAndProfile()
    if (!user || !profile) return { success: false, error: 'No autorizado' }

    const admin = createAdminClient()

    if (newActiveState) {
      try {
        const { data: current, error: selErr } = await admin
          .from('medical_services')
          .select('clinical_category')
          .eq('id', serviceId)
          .eq('vet_id', profile.id)
          .single()

        if (!selErr && current && !current.clinical_category) {
          return {
            success: false,
            error: 'No se puede activar un servicio sin categoría clínica. Por favor edítalo primero y selecciona su categoría.'
          }
        }
      } catch (selEx) {
        console.warn('[toggleServiceActiveStatus] Failed checking clinical_category:', selEx)
      }
    }

    const { error: adminErr } = await admin
      .from('medical_services')
      .update({ is_active: newActiveState, updated_at: new Date().toISOString() })
      .eq('id', serviceId)
      .eq('vet_id', profile.id)

    if (adminErr) throw adminErr

    // Invalidar catálogo en Redis tras conmutar estado
    await invalidateVetServicesCache(profile.id)

    return { success: true }
  } catch (err: any) {
    console.error('[toggleServiceActiveStatus] Error:', err)
    let msg = err.message || 'Error al cambiar estado del servicio'
    if (msg.includes('clinical_category') && msg.includes('schema cache')) {
      msg = 'Falta aplicar la migración en Supabase: Ejecuta la migración 139 (20260101000196_139_add_clinical_category_to_medical_services.sql) en el Editor SQL o recarga el Schema Cache de la API en Supabase.'
    }
    return { success: false, error: msg }
  }
}

/**
 * Elimina un servicio clínico.
 */
export async function deleteMedicalService(serviceId: string) {
  try {
    const { user, profile } = await getUserAndProfile()
    if (!user || !profile) return { success: false, error: 'No autorizado' }

    const admin = createAdminClient()
    const { error: adminErr } = await admin
      .from('medical_services')
      .delete()
      .eq('id', serviceId)
      .eq('vet_id', profile.id)

    if (adminErr) throw adminErr

    // Invalidar catálogo en Redis tras eliminación
    await invalidateVetServicesCache(profile.id)

    return { success: true }
  } catch (err: any) {
    console.error('[deleteMedicalService] Error:', err)
    let msg = err.message || 'Error al eliminar el servicio'
    if (err.code === '23503' || msg.includes('foreign key constraint') || msg.includes('appointment_services')) {
      msg = 'No se puede eliminar este servicio porque ya ha sido agendado en citas de tutores. En su lugar, desactiva la disponibilidad del servicio para que no vuelva a ser contratado.'
    }
    return { success: false, error: msg }
  }
}

/**
 * Autocategoriza e inactivos reactiva inteligentemente todos los servicios que carecen de categoría clínica.
 */
export async function autoCategorizeVetServices() {
  try {
    const { user, profile } = await getUserAndProfile()
    if (!user || !profile) return { success: false, error: 'No autorizado', count: 0 }

    const admin = createAdminClient()
    const { data: uncategorized, error: fetchErr } = await admin
      .from('medical_services')
      .select('id, name, description, clinical_category')
      .eq('vet_id', profile.id)
      .is('clinical_category', null)

    if (fetchErr || !uncategorized || uncategorized.length === 0) {
      return { success: true, count: 0 }
    }

    let updatedCount = 0
    for (const service of uncategorized) {
      const inferredCategory = inferClinicalCategory(service.name, service.description)
      const isPresencial = isPresencialOnlyCategory(inferredCategory)

      const updatePayload: Record<string, any> = {
        clinical_category: inferredCategory,
        is_active: true,
        updated_at: new Date().toISOString()
      }
      if (isPresencial) {
        updatePayload.modality = 'presencial'
      }

      const { error: updErr } = await admin
        .from('medical_services')
        .update(updatePayload)
        .eq('id', service.id)
        .eq('vet_id', profile.id)

      if (!updErr) updatedCount++
    }

    if (updatedCount > 0) {
      await invalidateVetServicesCache(profile.id)
    }

    return { success: true, count: updatedCount }
  } catch (err: any) {
    console.error('[autoCategorizeVetServices] Error:', err)
    return { success: false, error: err.message || 'Error al autocategorizar servicios', count: 0 }
  }
}
