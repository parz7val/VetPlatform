import { describe, it, expect } from 'vitest'
import { requiresProfessionalEvaluation } from './diagnosis-guardrail'

describe('requiresProfessionalEvaluation', () => {
  it('flags an explicit diagnosis request', () => {
    expect(requiresProfessionalEvaluation('¿Puedes diagnostica a mi perro?')).toBe(true)
  })

  it('flags a request for the exact disease name', () => {
    expect(requiresProfessionalEvaluation('¿Qué enfermedad tiene mi gato?')).toBe(true)
  })

  it('flags a request for a definitive confirmation', () => {
    expect(requiresProfessionalEvaluation('¿Es seguro que tiene parvovirus?')).toBe(true)
  })

  it('does not flag general informational questions', () => {
    expect(requiresProfessionalEvaluation('¿Cada cuánto hay que vacunar a un cachorro?')).toBe(false)
  })

  it('is accent- and case-insensitive', () => {
    expect(requiresProfessionalEvaluation('DIAGNÓSTICO EXACTO por favor')).toBe(true)
  })
})
