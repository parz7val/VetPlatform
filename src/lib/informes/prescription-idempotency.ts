/**
 * prescription-idempotency — insert the auto-generated prescription tied to a
 * medical_records publish event, without ever creating a duplicate.
 *
 * This is the second layer of the fix (see route.ts for the first layer: the
 * atomic one-way `is_published` flip). Even if the atomic flip is ever
 * bypassed or removed by a future change, `prescriptions.source_record_id` +
 * its partial unique index (migration 0001) makes a second insert for the
 * same record physically impossible at the DB level — this function just
 * turns that DB rejection into a clean no-op instead of a 500.
 *
 * Degrades gracefully if migration 0001 has not been applied yet: falls back
 * to an insert without `source_record_id` (PostgREST unknown column, PGRST204
 * — the code production actually sees; 42703 is also detected as
 * belt-and-braces) so publishing a report keeps working pre-migration — just
 * without the DB-level idempotency guarantee until the migration runs.
 */

// Minimal shape of the subset of the Supabase client this module needs —
// avoids importing the full @supabase/supabase-js SupabaseClient type so this
// stays trivially mockable in unit tests without a real client instance.
export interface PrescriptionInsertClient {
  from(table: 'prescriptions'): {
    insert(payload: Record<string, unknown>): PromiseLike<{ error: PostgresLikeError | null }>
  }
}

export interface PostgresLikeError {
  code?: string
  message?: string
}

export const POSTGRES_UNIQUE_VIOLATION = '23505'
export const POSTGRES_UNDEFINED_COLUMN = '42703'
// PostgREST reports an unknown payload column (e.g. source_record_id before
// migration 0001 runs) as PGRST204, not the underlying Postgres 42703 —
// that is the code production actually sees. 42703 is kept as belt-and-braces
// in case a future call path talks to Postgres directly.
export const POSTGREST_UNDEFINED_COLUMN = 'PGRST204'

export interface PublishPrescriptionPayload {
  pet_id: string
  vet_id: string
  medications: unknown[]
  general_notes: string
  source_record_id: string
  /** The consultation appointment this record (and therefore this
   * auto-generated prescription) came from, when known. `null` when the
   * record has no appointment link — either it predates migration 0005, or
   * it wasn't created from the consultation confirm flow. */
  appointment_id?: string | null
}

export type PrescriptionInsertOutcome =
  | { outcome: 'inserted' }
  | { outcome: 'inserted_without_source_record_id'; reason: 'migration_not_applied' }
  | { outcome: 'skipped_duplicate'; reason: 'already_issued_for_this_record' }
  | { outcome: 'failed'; error: PostgresLikeError }

export async function insertPrescriptionForPublish(
  admin: PrescriptionInsertClient,
  payload: PublishPrescriptionPayload
): Promise<PrescriptionInsertOutcome> {
  const { source_record_id, ...withoutSourceRecordId } = payload

  const { error } = await admin.from('prescriptions').insert({
    pet_id: payload.pet_id,
    vet_id: payload.vet_id,
    appointment_id: payload.appointment_id ?? null,
    medications: payload.medications,
    diet_instructions: null,
    general_notes: payload.general_notes,
    source_record_id,
  })

  if (!error) return { outcome: 'inserted' }

  if (error.code === POSTGRES_UNDEFINED_COLUMN || error.code === POSTGREST_UNDEFINED_COLUMN) {
    const { error: fallbackError } = await admin.from('prescriptions').insert(withoutSourceRecordId)
    if (fallbackError) return { outcome: 'failed', error: fallbackError }
    return { outcome: 'inserted_without_source_record_id', reason: 'migration_not_applied' }
  }

  if (error.code === POSTGRES_UNIQUE_VIOLATION) {
    return { outcome: 'skipped_duplicate', reason: 'already_issued_for_this_record' }
  }

  return { outcome: 'failed', error }
}

/**
 * Given the rows returned by the atomic one-way flip
 * (`.update({is_published:true,...}).eq('id',id).eq('is_published',false).select()`),
 * decide whether this request WON the race and must run publish side effects
 * (prescription insert + notifications). A 0-row result means another
 * concurrent request already published this record first.
 */
export function wonPublishRace(publishedRows: unknown[] | null | undefined): boolean {
  return Array.isArray(publishedRows) && publishedRows.length > 0
}
