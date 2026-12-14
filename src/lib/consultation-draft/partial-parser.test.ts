import { describe, it, expect } from 'vitest'
import { parsePartialDraft } from './partial-parser'

const VALID_DRAFT = {
  visit_type: 'consultation',
  reason: 'Decaimiento y vómitos',
  diagnosis: 'Gastroenteritis aguda leve',
  prognosis: 'Favorable',
  treatment: 'Dieta blanda y observación',
  notes: 'Sin contacto con otros animales',
  next_visit: '2026-07-20',
  exam: {
    weight: '12.5', temperature: '38.7', heart_rate: '90', respiratory_rate: '22',
    general_state: 'Regular', mucous: 'Normales', hydration: 'Normal',
    cardiovascular: 'Normal', respiratory: 'Normal', digestive: 'Leve',
    musculoskeletal: 'Normal', skin: 'Normal', lymph_nodes: 'Normal', other: 'Sin hallazgos',
  },
  medications: [{ name: 'Metronidazol', dose: '250mg', route: 'Oral', frequency: 'c/12h', duration: '5 días' }],
  vaccines: [{ name: 'Rabia', lot: 'A123', next_date: '2027-01-01', expiration_date: '2028-01-01', dose_type: 'refuerzo' }],
}

describe('parsePartialDraft', () => {
  it('parses fully valid, complete JSON as-is', () => {
    const result = parsePartialDraft(JSON.stringify(VALID_DRAFT))
    expect(result.reason).toBe('Decaimiento y vómitos')
    expect(result.diagnosis).toBe('Gastroenteritis aguda leve')
    expect(result.medications).toEqual(VALID_DRAFT.medications)
    expect(result.vaccines).toEqual(VALID_DRAFT.vaccines)
    expect(result.exam).toEqual(VALID_DRAFT.exam)
  })

  it('extracts a scalar field truncated mid-string (no closing quote/brace)', () => {
    const raw = '{"reason":"otitis en oreja izq'
    const result = parsePartialDraft(raw)
    expect(result.reason).toBe('otitis en oreja izq')
  })

  it('does not crash on a string truncated mid-array, and drops the incomplete entry', () => {
    // Truncated right after a key's colon inside the array element — the
    // closer can't produce valid JSON here (a value is missing), so this
    // falls through to the scalar-only regex fallback. `medications` is not
    // a scalar key, so it is correctly absent rather than half-built.
    const raw = '{"reason":"Otitis","medications":[{"name":'
    const result = parsePartialDraft(raw)
    expect(() => parsePartialDraft(raw)).not.toThrow()
    expect(result.reason).toBe('Otitis')
    expect(result.medications).toBeUndefined()
  })

  it('does not crash on a string truncated immediately after a colon', () => {
    const raw = '{"reason":'
    const result = parsePartialDraft(raw)
    expect(() => parsePartialDraft(raw)).not.toThrow()
    expect(result).toEqual({})
  })

  it('handles an escaped quote inside a truncated string without prematurely closing it', () => {
    const raw = '{"notes":"dijo \\"le duele\\" y luego'
    const result = parsePartialDraft(raw)
    expect(result.notes).toBe('dijo "le duele" y luego')
  })

  it('returns {} for empty input without throwing', () => {
    expect(parsePartialDraft('')).toEqual({})
    expect(() => parsePartialDraft('   ')).not.toThrow()
  })
})
