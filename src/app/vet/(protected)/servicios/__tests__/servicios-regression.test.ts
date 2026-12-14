import { describe, it, expect } from 'vitest'
import {
  parseDescriptionAndColor,
  buildDescriptionWithColor,
  validateMedicalServicePayload
} from '@/services/vet/services.utils'

describe('Services Module — Preventive Regression Suite', () => {
  it('preserves clean description text when color tags are absent', () => {
    const desc = 'Consulta general a domicilio'
    const parsed = parseDescriptionAndColor(desc)
    expect(parsed.cleanDesc).toBe('Consulta general a domicilio')
    expect(parsed.color).toBe('#3b82f6') // Default blue
  })

  it('correctly isolates hex colors and strips ||color: metadata', () => {
    const desc = 'Cirugía menor ||color:#8b5cf6'
    const parsed = parseDescriptionAndColor(desc)
    expect(parsed.cleanDesc).toBe('Cirugía menor')
    expect(parsed.color).toBe('#8b5cf6')
  })

  it('correctly builds description with color metadata tag', () => {
    const combined = buildDescriptionWithColor('Consulta de urgencia', '#ef4444')
    expect(combined).toBe('Consulta de urgencia ||color:#ef4444')
  })

  it('prevents saving services with empty name or negative price', () => {
    const invalidEmpty = validateMedicalServicePayload({ name: '', price: 10 })
    expect(invalidEmpty.valid).toBe(false)
    expect(invalidEmpty.error).toBe('El nombre del servicio es obligatorio.')

    const invalidPrice = validateMedicalServicePayload({ name: 'Vacunación', price: -5 })
    expect(invalidPrice.valid).toBe(false)
    expect(invalidPrice.error).toBe('El precio debe ser un número mayor o igual a 0.')
  })

  it('allows 0 price for free or promotional consultation services', () => {
    const freeService = validateMedicalServicePayload({ name: 'Evaluación Inicial Gratis', price: 0, clinical_category: 'consulta' })
    expect(freeService.valid).toBe(true)
  })
})
