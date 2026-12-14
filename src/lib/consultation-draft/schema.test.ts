import { describe, it, expect } from 'vitest'
import { parseDraft } from './schema'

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

describe('parseDraft', () => {
  it('parses a full valid draft with no warnings', () => {
    const result = parseDraft(JSON.stringify(VALID_DRAFT))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.reason).toBe('Decaimiento y vómitos')
    expect(result.draft.exam.temperature).toBe('38.7')
    expect(result.draft.medications).toHaveLength(1)
    expect(result.draft.vaccines).toHaveLength(1)
    expect(result.warnings).toHaveLength(0)
  })

  it('strips markdown fences before parsing', () => {
    const fenced = '```json\n' + JSON.stringify(VALID_DRAFT) + '\n```'
    const result = parseDraft(fenced)
    expect(result.ok).toBe(true)
  })

  it('recovers via first-{-to-last-} retry when there is leading/trailing prose', () => {
    const noisy = `Aquí está el borrador:\n${JSON.stringify(VALID_DRAFT)}\nEspero que ayude.`
    const result = parseDraft(noisy)
    expect(result.ok).toBe(true)
  })

  it('garbage input returns ok:false with errors, never a partial draft', () => {
    const result = parseDraft('esto no es JSON en absoluto {{{')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.length).toBeGreaterThan(0)
  })

  it('empty string returns ok:false', () => {
    const result = parseDraft('')
    expect(result.ok).toBe(false)
  })

  it('a JSON array (not an object) returns ok:false', () => {
    const result = parseDraft('[1,2,3]')
    expect(result.ok).toBe(false)
  })

  it('invalid enum on a body system falls back to N/E, never passes through', () => {
    const bad = { ...VALID_DRAFT, exam: { ...VALID_DRAFT.exam, cardiovascular: 'Inflamado' } }
    const result = parseDraft(JSON.stringify(bad))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.exam.cardiovascular).toBe('N/E')
    expect(result.warnings.some((w) => w.includes('cardiovascular'))).toBe(true)
  })

  it('invalid visit_type falls back to consultation', () => {
    const bad = { ...VALID_DRAFT, visit_type: 'urgencia-inventada' }
    const result = parseDraft(JSON.stringify(bad))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.visit_type).toBe('consultation')
  })

  it('a hallucinated non-numeric vital becomes "" — never passes through', () => {
    const bad = { ...VALID_DRAFT, exam: { ...VALID_DRAFT.exam, temperature: 'muy alta' } }
    const result = parseDraft(JSON.stringify(bad))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.exam.temperature).toBe('')
    expect(result.warnings.some((w) => w.includes('temperature'))).toBe(true)
  })

  it('a non-finite vital (Infinity/NaN-producing string) becomes ""', () => {
    const bad = { ...VALID_DRAFT, exam: { ...VALID_DRAFT.exam, heart_rate: 'Infinity' } }
    const result = parseDraft(JSON.stringify(bad))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.exam.heart_rate).toBe('')
  })

  it('unknown top-level fields are dropped silently', () => {
    const withExtra = { ...VALID_DRAFT, injected_field: 'should not appear', __proto__evil: true }
    const result = parseDraft(JSON.stringify(withExtra))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft).not.toHaveProperty('injected_field')
  })

  it('missing top-level narrative fields become null', () => {
    const partial = { visit_type: 'consultation', exam: {}, medications: [], vaccines: [] }
    const result = parseDraft(JSON.stringify(partial))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.reason).toBeNull()
    expect(result.draft.diagnosis).toBeNull()
    expect(result.draft.next_visit).toBeNull()
  })

  it('missing exam vitals/enums default to empty string, missing body systems default to N/E', () => {
    const partial = { exam: {}, medications: [], vaccines: [] }
    const result = parseDraft(JSON.stringify(partial))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.exam.weight).toBe('')
    expect(result.draft.exam.general_state).toBe('')
    expect(result.draft.exam.cardiovascular).toBe('N/E')
  })

  it('nameless medications and vaccines are dropped', () => {
    const bad = {
      ...VALID_DRAFT,
      medications: [{ name: '', dose: '10mg' }, { name: 'Real med', dose: '5mg' }],
      vaccines: [{ name: '' }, { name: 'Rabia' }],
    }
    const result = parseDraft(JSON.stringify(bad))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.medications).toHaveLength(1)
    expect(result.draft.medications[0].name).toBe('Real med')
    expect(result.draft.vaccines).toHaveLength(1)
    expect(result.draft.vaccines[0].name).toBe('Rabia')
  })

  it('caps medications/vaccines lists at 20 items and warns', () => {
    const many = Array.from({ length: 25 }, (_, i) => ({ name: `Med ${i}`, dose: '1' }))
    const bad = { ...VALID_DRAFT, medications: many }
    const result = parseDraft(JSON.stringify(bad))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.medications).toHaveLength(20)
    expect(result.warnings.some((w) => w.includes('medications'))).toBe(true)
  })

  it('invalid medication route falls back to empty string, does not invent Oral', () => {
    const bad = { ...VALID_DRAFT, medications: [{ name: 'X', dose: '1', route: 'Intravenosa-inventada' }] }
    const result = parseDraft(JSON.stringify(bad))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.medications[0].route).toBe('')
  })

  it('invalid vaccine date format is rejected, not passed through', () => {
    const bad = { ...VALID_DRAFT, vaccines: [{ name: 'Rabia', next_date: '20/07/2026' }] }
    const result = parseDraft(JSON.stringify(bad))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.draft.vaccines[0].next_date).toBe('')
  })

  describe('normVital hardening', () => {
    it('a whitespace-only string vital is discarded (Number("  ") === 0 must not slip through)', () => {
      const bad = { ...VALID_DRAFT, exam: { ...VALID_DRAFT.exam, temperature: '   ' } }
      const result = parseDraft(JSON.stringify(bad))
      expect(result.ok).toBe(true)
      if (!result.ok) return
      expect(result.draft.exam.temperature).toBe('')
      expect(result.warnings.length).toBeGreaterThan(0)
    })

    it('a boolean vital (Number(true) === 1) is rejected as wrong-typed', () => {
      const bad = { ...VALID_DRAFT, exam: { ...VALID_DRAFT.exam, weight: true } }
      const result = parseDraft(JSON.stringify(bad))
      expect(result.ok).toBe(true)
      if (!result.ok) return
      expect(result.draft.exam.weight).toBe('')
      expect(result.warnings.some((w) => w.includes('weight'))).toBe(true)
    })

    it('an array vital (Number([5]) === 5) is rejected as wrong-typed', () => {
      const bad = { ...VALID_DRAFT, exam: { ...VALID_DRAFT.exam, heart_rate: [5] } }
      const result = parseDraft(JSON.stringify(bad))
      expect(result.ok).toBe(true)
      if (!result.ok) return
      expect(result.draft.exam.heart_rate).toBe('')
    })

    it('a negative vital is discarded, never passed through', () => {
      const bad = { ...VALID_DRAFT, exam: { ...VALID_DRAFT.exam, respiratory_rate: '-10' } }
      const result = parseDraft(JSON.stringify(bad))
      expect(result.ok).toBe(true)
      if (!result.ok) return
      expect(result.draft.exam.respiratory_rate).toBe('')
      expect(result.warnings.some((w) => w.includes('respiratory_rate'))).toBe(true)
    })

    it.each([
      ['weight', '0.01'],
      ['weight', '500'],
      ['temperature', '20'],
      ['temperature', '50'],
      ['heart_rate', '5'],
      ['heart_rate', '5e10'],
      ['respiratory_rate', '1'],
      ['respiratory_rate', '1000'],
    ])('%s value "%s" outside its plausible range is discarded', (field, value) => {
      const bad = { ...VALID_DRAFT, exam: { ...VALID_DRAFT.exam, [field]: value } }
      const result = parseDraft(JSON.stringify(bad))
      expect(result.ok).toBe(true)
      if (!result.ok) return
      expect(result.draft.exam[field as keyof typeof result.draft.exam]).toBe('')
      expect(result.warnings.some((w) => w.includes(field))).toBe(true)
    })

    it('vitals within their plausible range still pass through unchanged', () => {
      const result = parseDraft(JSON.stringify(VALID_DRAFT))
      expect(result.ok).toBe(true)
      if (!result.ok) return
      expect(result.draft.exam.weight).toBe('12.5')
      expect(result.draft.exam.temperature).toBe('38.7')
      expect(result.draft.exam.heart_rate).toBe('90')
      expect(result.draft.exam.respiratory_rate).toBe('22')
      expect(result.warnings).toHaveLength(0)
    })
  })
})
