import { describe, it, expect } from 'vitest'
import {
  insertPrescriptionForPublish,
  wonPublishRace,
  type PrescriptionInsertClient,
  type PostgresLikeError,
} from './prescription-idempotency'

/**
 * A minimal in-memory fake of the `prescriptions` table that enforces the
 * same invariant as the real partial unique index
 * (`unique(source_record_id) where source_record_id is not null`), so these
 * tests exercise the actual dedup contract instead of a hand-waved mock.
 */
function makeFakePrescriptionsTable(opts?: { undefinedColumn?: boolean; undefinedColumnCode?: string }) {
  const rows: Record<string, unknown>[] = []
  const insertCalls: Record<string, unknown>[] = []

  const client: PrescriptionInsertClient = {
    from: () => ({
      insert: async (payload: Record<string, unknown>) => {
        insertCalls.push(payload)

        if (opts?.undefinedColumn && 'source_record_id' in payload) {
          const error: PostgresLikeError = {
            code: opts.undefinedColumnCode ?? 'PGRST204',
            message: 'column "source_record_id" does not exist',
          }
          return { error }
        }

        if (payload.source_record_id != null) {
          const clash = rows.some(r => r.source_record_id === payload.source_record_id)
          if (clash) {
            const error: PostgresLikeError = { code: '23505', message: 'duplicate key value violates unique constraint' }
            return { error }
          }
        }

        rows.push(payload)
        return { error: null }
      },
    }),
  }

  return { client, rows, insertCalls }
}

const basePayload = {
  pet_id: 'pet-1',
  vet_id: 'vet-1',
  medications: [{ name: 'Amoxicilina', dose: '250mg' }],
  general_notes: 'Receta generada automáticamente al publicar la consulta médica del 1 de enero.',
  source_record_id: 'record-1',
}

describe('insertPrescriptionForPublish', () => {
  it('inserts the prescription on the first publish', async () => {
    const { client, rows } = makeFakePrescriptionsTable()
    const outcome = await insertPrescriptionForPublish(client, basePayload)

    expect(outcome.outcome).toBe('inserted')
    expect(rows).toHaveLength(1)
  })

  it('does NOT insert a second prescription when the same record publishes concurrently (23505)', async () => {
    const { client, rows } = makeFakePrescriptionsTable()

    const first = await insertPrescriptionForPublish(client, basePayload)
    const second = await insertPrescriptionForPublish(client, basePayload)

    expect(first.outcome).toBe('inserted')
    expect(second.outcome).toBe('skipped_duplicate')
    expect(rows).toHaveLength(1) // exactly one prescription row exists, never two
  })

  it('falls back to inserting without source_record_id on PGRST204 (the code PostgREST actually returns pre-migration)', async () => {
    const { client, rows, insertCalls } = makeFakePrescriptionsTable({ undefinedColumn: true, undefinedColumnCode: 'PGRST204' })

    const outcome = await insertPrescriptionForPublish(client, basePayload)

    expect(outcome.outcome).toBe('inserted_without_source_record_id')
    expect(rows).toHaveLength(1)
    expect(insertCalls[1]).not.toHaveProperty('source_record_id')
  })

  it('falls back to inserting without source_record_id on 42703 (belt-and-braces, direct Postgres error)', async () => {
    const { client, rows, insertCalls } = makeFakePrescriptionsTable({ undefinedColumn: true, undefinedColumnCode: '42703' })

    const outcome = await insertPrescriptionForPublish(client, basePayload)

    expect(outcome.outcome).toBe('inserted_without_source_record_id')
    expect(rows).toHaveLength(1)
    expect(insertCalls[1]).not.toHaveProperty('source_record_id')
  })

  it('passes through appointment_id when the source record has one', async () => {
    const { client, insertCalls } = makeFakePrescriptionsTable()

    await insertPrescriptionForPublish(client, { ...basePayload, appointment_id: 'appt-1' })

    expect(insertCalls[0]).toMatchObject({ appointment_id: 'appt-1' })
  })

  it('defaults appointment_id to null when the source record has none', async () => {
    const { client, insertCalls } = makeFakePrescriptionsTable()

    await insertPrescriptionForPublish(client, basePayload)

    expect(insertCalls[0]).toMatchObject({ appointment_id: null })
  })

  it('surfaces unexpected errors instead of silently swallowing them', async () => {
    const client: PrescriptionInsertClient = {
      from: () => ({
        insert: async () => ({ error: { code: '23514', message: 'check constraint violated' } }),
      }),
    }

    const outcome = await insertPrescriptionForPublish(client, basePayload)
    expect(outcome.outcome).toBe('failed')
  })
})

describe('wonPublishRace', () => {
  it('returns true when the atomic flip UPDATE returned exactly one row', () => {
    expect(wonPublishRace([{ id: 'record-1' }])).toBe(true)
  })

  it('returns false when the atomic flip UPDATE matched zero rows (lost the race)', () => {
    expect(wonPublishRace([])).toBe(false)
  })

  it('returns false for null/undefined results', () => {
    expect(wonPublishRace(null)).toBe(false)
    expect(wonPublishRace(undefined)).toBe(false)
  })
})

describe('concurrent publish simulation (route-level contract)', () => {
  it('two concurrent publishes of the same record produce exactly one prescription and one notification pair', async () => {
    // Simulates the app-level effect of the atomic `.eq('is_published', false)` flip:
    // only the request whose WHERE clause matched gets rows back and is allowed
    // to run side effects. The second "request" here never calls
    // insertPrescriptionForPublish at all, mirroring the route's wonPublishRace guard.
    const { client, rows } = makeFakePrescriptionsTable()
    const notifyCalls: string[] = []

    async function simulatePublishRequest(wonRace: boolean) {
      if (!wonRace) return // route returns early — no side effects
      await insertPrescriptionForPublish(client, basePayload)
      notifyCalls.push('record_published')
      notifyCalls.push('prescription_ready')
    }

    // Request A's atomic flip wins (is_published false -> true, 1 row back).
    // Request B's atomic flip loses (is_published already true, 0 rows back).
    await Promise.all([
      simulatePublishRequest(true),
      simulatePublishRequest(false),
    ])

    expect(rows).toHaveLength(1)
    expect(notifyCalls).toEqual(['record_published', 'prescription_ready'])
  })
})
