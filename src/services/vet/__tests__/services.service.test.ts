import { describe, it, expect } from 'vitest'
import {
  parseDescriptionAndColor,
  buildDescriptionWithColor,
  validateMedicalServicePayload
} from '../services.utils'

describe('Services Service — Pure Domain Logic & Validation', () => {
  it('correctly parses description and color tag metadata', () => {
    expect(parseDescriptionAndColor(null)).toEqual({ color: '#3b82f6', cleanDesc: '' })
    expect(parseDescriptionAndColor('')).toEqual({ color: '#3b82f6', cleanDesc: '' })
    expect(parseDescriptionAndColor('Consulta médica ||color:#ef4444')).toEqual({
      color: '#ef4444',
      cleanDesc: 'Consulta médica'
    })
  })

  it('builds combined description with color tag correctly', () => {
    expect(buildDescriptionWithColor('Consulta general', '#10b981')).toBe('Consulta general ||color:#10b981')
    expect(buildDescriptionWithColor('', '#8b5cf6')).toBe('||color:#8b5cf6')
  })

  it('validates service payload rejecting invalid names, negative prices, and missing clinical categories', () => {
    const invalidName = { name: '   ', price: 50, duration_minutes: 30, clinical_category: 'consulta' as const }
    expect(validateMedicalServicePayload(invalidName)).toEqual({
      valid: false,
      error: 'El nombre del servicio es obligatorio.'
    })

    const invalidPrice = { name: 'Consulta', price: -10, duration_minutes: 30, clinical_category: 'consulta' as const }
    expect(validateMedicalServicePayload(invalidPrice)).toEqual({
      valid: false,
      error: 'El precio debe ser un número mayor o igual a 0.'
    })

    const missingCategory = { name: 'Consulta', price: 20, duration_minutes: 30 }
    expect(validateMedicalServicePayload(missingCategory)).toEqual({
      valid: false,
      error: 'Debe seleccionar una categoría clínica para activar el servicio.'
    })

    const validPayload = { name: 'Consulta General', price: 45.5, duration_minutes: 30, clinical_category: 'consulta' as const }
    expect(validateMedicalServicePayload(validPayload)).toEqual({
      valid: true
    })
  })
})
