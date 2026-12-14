import { createAdminClient } from '@/lib/supabase/admin'

export interface VetRatingSummary {
  average: number
  count: number
}

export interface ExistingRating {
  rating: number
  comment: string | null
  is_anonymous: boolean
  created_at?: string
}

export interface OwnerRateEligibility {
  canRate: boolean
  appointmentId: string | null
  existingRating: ExistingRating | null
  reason?: string
}

export interface SubmitVetRatingInput {
  ownerProfileId: string
  vetId: string
  rating: number
  comment?: string | null
  isAnonymous?: boolean
}

/**
 * Calculates the aggregate rating summary (average and total count) for a veterinarian.
 */
export async function getVetRatingSummary(vetId: string): Promise<VetRatingSummary> {
  const admin = createAdminClient()

  const { data: completedAppts, error: apptsError } = await admin
    .from('appointments')
    .select('id')
    .eq('vet_id', vetId)
    .eq('status', 'completed')

  if (apptsError) {
    console.error('[ratings.service] getVetRatingSummary appointments error:', apptsError.message)
    return { average: 0, count: 0 }
  }

  if (!completedAppts || completedAppts.length === 0) {
    return { average: 0, count: 0 }
  }

  const apptIds = completedAppts.map(a => a.id)
  const { data: ratingRows, error: ratingsError } = await admin
    .from('appointment_ratings')
    .select('rating')
    .eq('rated_by', 'owner')
    .in('appointment_id', apptIds)

  if (ratingsError) {
    console.error('[ratings.service] getVetRatingSummary ratings error:', ratingsError.message)
    return { average: 0, count: 0 }
  }

  if (!ratingRows || ratingRows.length === 0) {
    return { average: 0, count: 0 }
  }

  const total = ratingRows.reduce((acc, r) => acc + (r.rating || 0), 0)
  const count = ratingRows.length
  const average = Math.round((total / count) * 10) / 10

  return { average, count }
}

/**
 * Verifies whether the authenticated pet owner is eligible to rate a veterinarian
 * based on completed clinical consultations (anti-fraud & clinical integrity).
 */
export async function checkOwnerCanRateVet(
  ownerProfileId: string,
  vetId: string
): Promise<OwnerRateEligibility> {
  const admin = createAdminClient()

  // 1. Fetch completed appointments between this owner and vet
  const { data: appts, error: apptError } = await admin
    .from('appointments')
    .select('id, appointment_date')
    .eq('owner_id', ownerProfileId)
    .eq('vet_id', vetId)
    .eq('status', 'completed')
    .order('appointment_date', { ascending: false })

  if (apptError) {
    console.error('[ratings.service] checkOwnerCanRateVet error:', apptError.message)
    return {
      canRate: false,
      appointmentId: null,
      existingRating: null,
      reason: 'Error al consultar citas completadas',
    }
  }

  if (!appts || appts.length === 0) {
    return {
      canRate: false,
      appointmentId: null,
      existingRating: null,
      reason: 'Para valorar a un profesional debes haber completado al menos una consulta médica con él.',
    }
  }

  const apptIds = appts.map(a => a.id)

  // 2. Check if any of these completed appointments already has an owner rating
  const { data: existingRatings, error: ratingsError } = await admin
    .from('appointment_ratings')
    .select('appointment_id, rating, comment, is_anonymous, created_at')
    .eq('rated_by', 'owner')
    .in('appointment_id', apptIds)
    .order('created_at', { ascending: false })

  if (ratingsError) {
    console.error('[ratings.service] checkOwnerCanRateVet ratings query error:', ratingsError.message)
  }

  if (existingRatings && existingRatings.length > 0) {
    const latestRating = existingRatings[0]
    return {
      canRate: true,
      appointmentId: latestRating.appointment_id,
      existingRating: {
        rating: latestRating.rating,
        comment: latestRating.comment,
        is_anonymous: latestRating.is_anonymous,
        created_at: latestRating.created_at,
      },
    }
  }

  // Eligible to rate the most recent completed appointment
  return {
    canRate: true,
    appointmentId: appts[0].id,
    existingRating: null,
  }
}

/**
 * Submits or updates an owner's rating for a veterinarian.
 */
export async function submitVetRating(input: SubmitVetRatingInput): Promise<{
  success: boolean
  summary: VetRatingSummary
}> {
  const { ownerProfileId, vetId, rating, comment, isAnonymous } = input

  if (!rating || rating < 1 || rating > 5) {
    throw new Error('La calificación debe ser un valor entre 1 y 5 estrellas.')
  }

  const eligibility = await checkOwnerCanRateVet(ownerProfileId, vetId)
  if (!eligibility.canRate || !eligibility.appointmentId) {
    throw new Error(eligibility.reason || 'No cumples con los requisitos para calificar a este veterinario.')
  }

  const admin = createAdminClient()
  const { error: upsertError } = await admin
    .from('appointment_ratings')
    .upsert({
      appointment_id: eligibility.appointmentId,
      rated_by: 'owner',
      rating,
      comment: comment?.trim() || null,
      is_anonymous: Boolean(isAnonymous),
    }, { onConflict: 'appointment_id,rated_by' })

  if (upsertError) {
    console.error('[ratings.service] submitVetRating upsert error:', upsertError.message)
    throw new Error(`Error al guardar la valoración: ${upsertError.message}`)
  }

  const summary = await getVetRatingSummary(vetId)
  return { success: true, summary }
}
