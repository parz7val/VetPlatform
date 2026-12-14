import { describe, it, expect } from 'vitest'
import { decideVetLinkedToOwner, isVetLinkedToOwner } from './vet-owner-link'

describe('decideVetLinkedToOwner (pure core)', () => {
  it('allows when the vet is directly assigned to one of the owner\'s pets', () => {
    expect(
      decideVetLinkedToOwner({ isAssignedToAnyPet: true, hasAppointmentWithOwner: false })
    ).toBe(true)
  })

  it('allows when the vet has any appointment with the owner', () => {
    expect(
      decideVetLinkedToOwner({ isAssignedToAnyPet: false, hasAppointmentWithOwner: true })
    ).toBe(true)
  })

  it('denies when neither condition holds', () => {
    expect(
      decideVetLinkedToOwner({ isAssignedToAnyPet: false, hasAppointmentWithOwner: false })
    ).toBe(false)
  })

  it('allows when both conditions hold', () => {
    expect(
      decideVetLinkedToOwner({ isAssignedToAnyPet: true, hasAppointmentWithOwner: true })
    ).toBe(true)
  })

  it('denies inconditionally when explicit revocation exists (isExplicitlyRevoked: true)', () => {
    expect(
      decideVetLinkedToOwner({
        isAssignedToAnyPet: true,
        hasAppointmentWithOwner: true,
        isExplicitlyRevoked: true
      })
    ).toBe(false)
  })
})

/**
 * Minimal fake Supabase client covering just the `.from().select().eq()...`
 * chain shape used by isVetLinkedToOwner.
 */
function makeFakeAdmin(opts: {
  assignedPetsRows?: { id: string }[]
  assignedPetsError?: { message: string; code?: string } | null
  appointmentRows?: { id: string }[]
  appointmentError?: { message: string; code?: string } | null
  consentData?: { id: string; status: string; can_prescribe: boolean; can_view_history: boolean } | null
}) {
  const calls: string[] = []

  return {
    calls,
    client: {
      from(table: string) {
        calls.push(table)
        const chain: any = {
          select() { return chain },
          eq() { return chain },
          gte() { return chain },
          limit() {
            const res = Promise.resolve({
              data: table === 'pets'
                ? (opts.assignedPetsRows ?? [])
                : table === 'appointments'
                ? (opts.appointmentRows ?? [])
                : (opts.consentData ? [opts.consentData] : []),
              error: table === 'pets'
                ? (opts.assignedPetsError ?? null)
                : table === 'appointments'
                ? (opts.appointmentError ?? null)
                : null
            })
            return Object.assign(res, {
              maybeSingle: () => Promise.resolve({
                data: opts.consentData ?? null,
                error: null
              })
            })
          },
          maybeSingle() {
            return Promise.resolve({
              data: opts.consentData ?? null,
              error: null
            })
          },
          then(resolve: any) {
            if (table === 'pets') return resolve({ data: opts.assignedPetsRows ?? [], error: opts.assignedPetsError ?? null })
            if (table === 'appointments') return resolve({ data: opts.appointmentRows ?? [], error: opts.appointmentError ?? null })
            return resolve({ data: opts.consentData ? [opts.consentData] : [], error: null })
          }
        }
        return chain
      },
    } as any,
  }
}

describe('isVetLinkedToOwner (Supabase-backed)', () => {
  it('returns linked:true when an assigned pet is found', async () => {
    const { client } = makeFakeAdmin({ assignedPetsRows: [{ id: 'pet-1' }] })
    const result = await isVetLinkedToOwner(client, 'vet-1', 'owner-1')
    expect(result).toEqual({ linked: true, error: null })
  })

  it('returns linked:true when an appointment is found', async () => {
    const { client } = makeFakeAdmin({ appointmentRows: [{ id: 'appt-1' }] })
    const result = await isVetLinkedToOwner(client, 'vet-1', 'owner-1')
    expect(result).toEqual({ linked: true, error: null })
  })

  it('returns linked:false, error:null when neither condition holds (honest denial)', async () => {
    const { client } = makeFakeAdmin({})
    const result = await isVetLinkedToOwner(client, 'vet-1', 'owner-1')
    expect(result).toEqual({ linked: false, error: null })
  })

  it('returns linked:false when explicit revocation is found in medical_consents', async () => {
    const { client } = makeFakeAdmin({
      appointmentRows: [{ id: 'appt-1' }],
      consentData: { id: 'c-1', status: 'revoked', can_prescribe: false, can_view_history: false }
    })
    const result = await isVetLinkedToOwner(client, 'vet-1', 'owner-1')
    expect(result).toEqual({ linked: false, error: null })
  })

  it('surfaces a real DB error instead of collapsing it into a false denial', async () => {
    const { client } = makeFakeAdmin({
      assignedPetsError: { message: 'connection reset', code: '57P01' },
    })
    const result = await isVetLinkedToOwner(client, 'vet-1', 'owner-1')
    expect(result.linked).toBe(false)
    expect(result.error).toEqual({ message: 'connection reset', code: '57P01' })
  })
})
