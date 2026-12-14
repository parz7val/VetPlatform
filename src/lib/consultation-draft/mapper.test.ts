import { describe, it, expect } from 'vitest'
import { draftToInformesPayload } from './mapper'
import { emptyDraft } from './contract'

describe('draftToInformesPayload', () => {
  it('maps a full draft to the informes payload shape', () => {
    const draft = {
      ...emptyDraft(),
      reason: 'Consulta de control',
      diagnosis: 'Sano',
      medications: [{ name: 'Amoxicilina', dose: '250mg', route: 'Oral', frequency: 'c/8h', duration: '7 días' }],
      vaccines: [{ name: 'Rabia', lot: 'L1', next_date: '2027-01-01', expiration_date: '2028-01-01', dose_type: 'unica' }],
    }
    const result = draftToInformesPayload(draft, { pet_id: 'pet-1', visit_date: '2026-07-13' })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.payload.pet_id).toBe('pet-1')
    expect(result.payload.visit_date).toBe('2026-07-13')
    expect(result.payload.reason).toBe('Consulta de control')
    expect(result.payload.medications).toHaveLength(1)
    expect(result.payload.vaccines).toHaveLength(1)
    expect(result.payload.physical_exam).toEqual(draft.exam)
  })

  it('requires pet_id', () => {
    const draft = { ...emptyDraft(), reason: 'x' }
    const result = draftToInformesPayload(draft, { pet_id: '', visit_date: '2026-07-13' })
    expect(result.ok).toBe(false)
  })

  it('requires visit_date', () => {
    const draft = { ...emptyDraft(), reason: 'x' }
    const result = draftToInformesPayload(draft, { pet_id: 'pet-1', visit_date: '' })
    expect(result.ok).toBe(false)
  })

  it('requires a non-empty reason', () => {
    const draft = { ...emptyDraft(), reason: null }
    const result = draftToInformesPayload(draft, { pet_id: 'pet-1', visit_date: '2026-07-13' })
    expect(result.ok).toBe(false)
  })

  it('rejects a whitespace-only reason', () => {
    const draft = { ...emptyDraft(), reason: '   ' }
    const result = draftToInformesPayload(draft, { pet_id: 'pet-1', visit_date: '2026-07-13' })
    expect(result.ok).toBe(false)
  })
})
