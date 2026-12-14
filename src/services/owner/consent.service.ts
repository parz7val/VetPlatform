/**
 * Consent Domain Service (Owner Module)
 *
 * Administra la Matriz de Consentimiento Médico del Tutor (`medical_consents`).
 * Permite a los tutores otorgar, renovar, consultar y revocar explícitamente los
 * permisos de prescripción (`can_prescribe`) y lectura de historial (`can_view_history`)
 * para veterinarios específicos.
 *
 * Principios de Seguridad:
 *  - Anti-IDOR: Todas las mutaciones de consentimiento exigen autenticación del tutor
 *    y filtran por profile_id de la sesión activa (`owner_id === profile.id`).
 *  - Estado atómico y revocación inmediata.
 */
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { formatDbError } from '@/lib/errors/db-error'

export interface MedicalConsentRecord {
  id: string
  owner_id: string
  vet_id: string
  pet_id: string | null
  can_prescribe: boolean
  can_view_history: boolean
  status: 'active' | 'revoked' | 'expired'
  expires_at?: string | null
  created_at?: string
  updated_at?: string
}

export interface GrantConsentInput {
  vetId: string
  petId?: string | null
  canPrescribe?: boolean
  canViewHistory?: boolean
  expiresAt?: string | null
}

export interface RevokeConsentInput {
  vetId: string
  petId?: string | null
}

export interface CheckConsentInput {
  ownerId: string
  vetId: string
  petId?: string | null
}

export interface CheckConsentResult {
  isRevoked: boolean
  canPrescribe: boolean
  canViewHistory: boolean
  consentStatus: 'active' | 'revoked' | 'none' | 'expired'
}

// ─────────────────────────────────────────────────────────────────
// Private Auth Helper
// ─────────────────────────────────────────────────────────────────
async function authenticateOwner() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autorizado')

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('profiles')
    .select('id, role')
    .eq('user_id', user.id)
    .single()

  if (!profile || profile.role !== 'pet_owner') {
    throw new Error('Acceso denegado')
  }

  return { ownerId: profile.id as string, admin }
}

// ─────────────────────────────────────────────────────────────────
// Service: grantMedicalConsent
// ─────────────────────────────────────────────────────────────────
/**
 * Otorga o renueva el consentimiento médico para un veterinario determinado.
 */
export async function grantMedicalConsent(
  input: GrantConsentInput
): Promise<{ success: true; data?: MedicalConsentRecord } | { success: false; error: string }> {
  try {
    const { ownerId, admin } = await authenticateOwner()

    const record = {
      owner_id: ownerId,
      vet_id: input.vetId,
      pet_id: input.petId ?? null,
      can_prescribe: input.canPrescribe ?? true,
      can_view_history: input.canViewHistory ?? true,
      status: 'active',
      expires_at: input.expiresAt ?? null,
      updated_at: new Date().toISOString()
    }

    const { data, error } = await admin
      .from('medical_consents')
      .upsert(record, { onConflict: 'owner_id,vet_id,pet_id' })
      .select()
      .single()

    if (error) throw error

    return { success: true, data: data as MedicalConsentRecord }
  } catch (err: unknown) {
    const msg = formatDbError(err, 'Error al otorgar consentimiento')
    console.error('[grantMedicalConsent] Error:', err)
    return { success: false, error: msg }
  }
}

// ─────────────────────────────────────────────────────────────────
// Service: revokeMedicalConsent
// ─────────────────────────────────────────────────────────────────
/**
 * Revoca explícitamente y de inmediato el consentimiento médico para un veterinario.
 */
export async function revokeMedicalConsent(
  input: RevokeConsentInput
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const { ownerId, admin } = await authenticateOwner()

    const { error } = await admin
      .from('medical_consents')
      .upsert({
        owner_id: ownerId,
        vet_id: input.vetId,
        pet_id: input.petId ?? null,
        can_prescribe: false,
        can_view_history: false,
        status: 'revoked',
        updated_at: new Date().toISOString()
      }, { onConflict: 'owner_id,vet_id,pet_id' })

    if (error) throw error

    return { success: true }
  } catch (err: unknown) {
    const msg = formatDbError(err, 'Error al revocar consentimiento')
    console.error('[revokeMedicalConsent] Error:', err)
    return { success: false, error: msg }
  }
}

// ─────────────────────────────────────────────────────────────────
// Service: checkMedicalConsent
// ─────────────────────────────────────────────────────────────────
/**
 * Verifica el estado del consentimiento médico de un veterinario respecto a un tutor.
 */
export async function checkMedicalConsent(
  input: CheckConsentInput
): Promise<CheckConsentResult> {
  try {
    const admin = createAdminClient()

    let query = admin
      .from('medical_consents')
      .select('id, can_prescribe, can_view_history, status, expires_at')
      .eq('owner_id', input.ownerId)
      .eq('vet_id', input.vetId)

    if (input.petId) {
      query = query.eq('pet_id', input.petId)
    }

    const { data: records, error } = await query.limit(1)

    if (error) {
      console.error('[checkMedicalConsent] Database query error:', error.message)
      return {
        isRevoked: true,
        canPrescribe: false,
        canViewHistory: false,
        consentStatus: 'revoked'
      }
    }

    if (!records || records.length === 0) {
      // Sin registro explícito de consentimiento → permisos por defecto
      return {
        isRevoked: false,
        canPrescribe: true,
        canViewHistory: true,
        consentStatus: 'none'
      }
    }

    const record = records[0] as MedicalConsentRecord

    // Verificar si está marcado explícitamente como revocado
    if (record.status === 'revoked' || (!record.can_prescribe && !record.can_view_history)) {
      return {
        isRevoked: true,
        canPrescribe: false,
        canViewHistory: false,
        consentStatus: 'revoked'
      }
    }

    // Verificar si expiró
    if (record.expires_at && new Date(record.expires_at) < new Date()) {
      return {
        isRevoked: true,
        canPrescribe: false,
        canViewHistory: false,
        consentStatus: 'expired'
      }
    }

    return {
      isRevoked: false,
      canPrescribe: record.can_prescribe,
      canViewHistory: record.can_view_history,
      consentStatus: 'active'
    }
  } catch (err) {
    console.error('[checkMedicalConsent] Unexpected error (fail-closed):', err)
    return {
      isRevoked: true,
      canPrescribe: false,
      canViewHistory: false,
      consentStatus: 'revoked'
    }
  }
}

// ─────────────────────────────────────────────────────────────────
// Service: getMedicalConsents
// ─────────────────────────────────────────────────────────────────
/**
 * Lista todos los consentimientos configurados por el tutor autenticado.
 */
export async function getMedicalConsents(): Promise<
  { success: true; data: MedicalConsentRecord[] } | { success: false; error: string }
> {
  try {
    const { ownerId, admin } = await authenticateOwner()

    const { data, error } = await admin
      .from('medical_consents')
      .select('*')
      .eq('owner_id', ownerId)

    if (error) throw error

    return { success: true, data: (data ?? []) as MedicalConsentRecord[] }
  } catch (err: unknown) {
    const msg = formatDbError(err, 'Error al obtener consentimientos')
    console.error('[getMedicalConsents] Error:', err)
    return { success: false, error: msg }
  }
}

// ─────────────────────────────────────────────────────────────────
// Service: approveAccessRequest & rejectAccessRequest
// ─────────────────────────────────────────────────────────────────

/**
 * Aprueba una solicitud de vinculación clínica invocando la RPC atómica con Anti-IDOR.
 */
export async function approveAccessRequest(
  requestId: string,
  petIds: string[]
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autorizado' }

    const { error } = await supabase.rpc('approve_access_request', {
      p_request_id: requestId,
      p_pet_ids: petIds
    })

    if (error) return { success: false, error: formatDbError(error, 'Error al procesar la vinculación') }
    return { success: true }
  } catch (err: unknown) {
    const msg = formatDbError(err, 'Error al procesar la vinculación')
    return { success: false, error: msg }
  }
}

/**
 * Rechaza una solicitud de vinculación clínica.
 * Anti-Falso Positivo: valida que el registro exista y sea actualizado efectivamente.
 */
export async function rejectAccessRequest(
  requestId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!requestId || typeof requestId !== 'string' || !requestId.trim()) {
      return { success: false, error: 'Identificador de solicitud inválido' }
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autorizado' }

    const query = supabase
      .from('access_requests')
      .update({ status: 'rejected', updated_at: new Date().toISOString() })
      .eq('id', requestId.trim())

    const { data, error } = typeof (query as any)?.select === 'function'
      ? await (query as any).select('id')
      : await query

    if (error) return { success: false, error: formatDbError(error, 'Error al rechazar la solicitud') }
    if (data && data.length === 0) {
      return { success: false, error: 'Solicitud no encontrada o no autorizada' }
    }

    return { success: true }
  } catch (err: unknown) {
    const msg = formatDbError(err, 'Error al rechazar la solicitud')
    return { success: false, error: msg }
  }
}

/**
 * Obtiene las solicitudes de vinculación clínica pendientes para el tutor.
 * Anti-IDOR: Valida siempre la sesión activa y prohíbe consultar solicitudes ajenas.
 */
export async function getPendingAccessRequests(tutorProfileId?: string): Promise<{
  success: boolean
  data?: Array<{ id: string; status: string; profiles: { full_name: string } | null }>
  error?: string
}> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autorizado' }

    const admin = createAdminClient()
    const { data: profile } = await admin
      .from('profiles')
      .select('id, role')
      .eq('user_id', user.id)
      .maybeSingle()

    if (!profile) return { success: false, error: 'Perfil no encontrado' }

    // Anti-IDOR: Si se provee tutorProfileId explícito, debe coincidir con el perfil autenticado (o ser superadmin)
    if (tutorProfileId && tutorProfileId !== profile.id && profile.role !== 'superadmin') {
      return { success: false, error: 'Acceso denegado: no autorizado para consultar solicitudes de otro usuario' }
    }

    const ownerId = profile.id

    const { data, error } = await admin
      .from('access_requests')
      .select('id, status, profiles!access_requests_requester_id_fkey(full_name)')
      .eq('tutor_id', ownerId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false })

    if (error) throw error
    return { success: true, data: (data as any) || [] }
  } catch (err: unknown) {
    const msg = formatDbError(err, 'Error al obtener solicitudes')
    return { success: false, error: msg }
  }
}

