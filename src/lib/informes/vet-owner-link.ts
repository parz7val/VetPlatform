/**
 * vet-owner-link — shared owner-scoped "is this vet linked to this owner"
 * predicate.
 *
 * Canonical rule, sourced from GET /api/vet/pets
 * (src/app/api/vet/pets/route.ts:18-46) — the same query that already backs
 * the /vet/informes/new patient picker and NewAppointmentModal. A vet is
 * linked to an owner iff:
 *   - the owner has a pet with pets.assigned_vet_id = vet.id (active pets
 *     only, mirroring the pets route), OR
 *   - an appointments row exists with vet_id = vet.id AND owner_id = owner.id
 *     within the last 12 months (created_at >= 12 months ago).
 *
 * REGLA DE REVOCACIÓN DEL TUTOR:
 *   Si el tutor ha revocado explícitamente el consentimiento médico para este
 *   veterinario (`isExplicitlyRevoked: true` en `medical_consents`), el vínculo
 *   devuelve `linked: false` incondicionalmente, anulando cualquier cita
 *   histórica previa.
 */

import type { SupabaseClient } from '@supabase/supabase-js'

export interface VetOwnerLinkFacts {
  isAssignedToAnyPet: boolean
  hasAppointmentWithOwner: boolean
  isExplicitlyRevoked?: boolean
}

/** Pure decision core — unit-testable without touching Supabase. */
export function decideVetLinkedToOwner(facts: VetOwnerLinkFacts): boolean {
  if (facts.isExplicitlyRevoked) return false
  return facts.isAssignedToAnyPet || facts.hasAppointmentWithOwner
}

export interface VetOwnerLinkQueryError {
  message: string
  code?: string
}

export type VetOwnerLinkResult =
  | { linked: boolean; error: null }
  | { linked: false; error: VetOwnerLinkQueryError }

/**
 * Runs the DB lookups behind {@link decideVetLinkedToOwner} and returns
 * an honest result: `error` is populated only on a real query failure, never
 * conflated with a legitimate "not linked" outcome (`linked: false, error:
 * null`). Callers should treat a non-null `error` as a 500, not a 403/404.
 */
export async function isVetLinkedToOwner(
  admin: SupabaseClient,
  vetProfileId: string,
  ownerId: string
): Promise<VetOwnerLinkResult> {
  const twelveMonthsAgo = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString()

  const [assignedResult, apptResult, consentResult] = await Promise.all([
    admin
      .from('pets')
      .select('id')
      .eq('assigned_vet_id', vetProfileId)
      .eq('owner_id', ownerId)
      .eq('is_active', true)
      .limit(1),
    admin
      .from('appointments')
      .select('id')
      .eq('vet_id', vetProfileId)
      .eq('owner_id', ownerId)
      .gte('created_at', twelveMonthsAgo)
      .limit(1),
    admin
      .from('medical_consents')
      .select('id, status, can_prescribe, can_view_history')
      .eq('vet_id', vetProfileId)
      .eq('owner_id', ownerId)
      .limit(1)
      .maybeSingle()
  ])

  if (assignedResult.error) return { linked: false, error: assignedResult.error }
  if (apptResult.error) return { linked: false, error: apptResult.error }

  const isAssignedToAnyPet = Array.isArray(assignedResult.data) && assignedResult.data.length > 0
  const hasAppointmentWithOwner = Array.isArray(apptResult.data) && apptResult.data.length > 0

  let isExplicitlyRevoked = false
  if (consentResult?.data) {
    const consent = consentResult.data
    if (consent.status === 'revoked' || (!consent.can_prescribe && !consent.can_view_history)) {
      isExplicitlyRevoked = true
    }
  }

  return {
    linked: decideVetLinkedToOwner({ isAssignedToAnyPet, hasAppointmentWithOwner, isExplicitlyRevoked }),
    error: null,
  }
}
