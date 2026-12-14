import { describe, it, expect } from 'vitest'
import {
  calculateInformesDashboardMetrics,
  formatInformesISOStrings,
  safeParseDate,
  safeString,
  enrichPrescriptionDTOs
} from '../informes.service'

describe('Informes Service — Remediation & Pure Domain Logic', () => {
  it('safeParseDate returns null for null, undefined, or empty strings without falling back to today or 1970', () => {
    expect(safeParseDate(null)).toBeNull()
    expect(safeParseDate(undefined)).toBeNull()
    expect(safeParseDate('')).toBeNull()
    expect(safeParseDate('invalid-date')).toBeNull()

    const valid = safeParseDate('2026-07-15T10:00:00Z')
    expect(valid).toBeInstanceOf(Date)
    expect(valid?.getFullYear()).toBe(2026)
  })

  it('safeString safely coerces numbers, objects, and nulls without throwing TypeError', () => {
    expect(safeString(123)).toBe('123')
    expect(safeString(null)).toBe('')
    expect(safeString(undefined)).toBe('')
    expect(safeString('hola')).toBe('hola')
  })

  it('calculates metrics correctly without data skew when dates are null or missing', () => {
    const mockReports = [
      { id: 'rep-1', visit_date: '2026-07-15T10:00:00Z', notes: 'Asistido por IA', pets: { name: 'Firulais' } },
      { id: 'rep-2', visit_date: null, notes: 'Sin fecha registrada', pets: { name: 'Michi' } }, // Must be ignored, not counted as today!
      { id: 'rep-a', visit_date: '2026-06-15T09:00:00Z', notes: 'Consulta mes pasado', pets: { name: 'Firulais' } }
    ]

    const mockPrescriptions = [
      { id: 'rx-1', created_at: '2026-07-20T10:00:00Z', medications: [{ name: 'Amoxicilina', duration: '7' }], is_active: true }
    ]

    const metrics = calculateInformesDashboardMetrics(mockReports, mockPrescriptions, new Date('2026-07-23T12:00:00Z'))

    expect(metrics.reportsCount).toBe(1) // Only rep-1 is in July 2026. rep-2 is null and ignored!
    expect(metrics.activePrescriptions).toBe(1)
    expect(metrics.activePatients).toBe(2) // Firulais + Michi
  })

  it('enrichPrescriptionDTOs computes is_active deterministically in UTC for RSC hydration safety', () => {
    const now = new Date('2026-07-23T12:00:00Z')
    const rawPrescriptions = [
      {
        id: 'rx-active',
        created_at: '2026-07-20T10:00:00Z',
        medications: [{ name: 'Paracetamol', duration: '7' }] // Expires 2026-07-27 -> Active!
      },
      {
        id: 'rx-expired',
        created_at: '2026-05-01T10:00:00Z',
        medications: [{ name: 'Jarabe', duration: '5' }] // Expired -> Not active!
      }
    ]

    const enriched = enrichPrescriptionDTOs(rawPrescriptions, now)
    expect(enriched[0].is_active).toBe(true)
    expect(enriched[1].is_active).toBe(false)
  })

  it('formats dates as ISO 8601 strings to guarantee RSC serialization safety', () => {
    const rawItems = [
      { id: 'rec-1', visit_date: '2026-07-20', created_at: new Date('2026-07-20T10:00:00Z') }
    ]

    const formatted = formatInformesISOStrings(rawItems)
    expect(typeof formatted[0].created_at).toBe('string')
    expect(formatted[0].created_at).toBe('2026-07-20T10:00:00.000Z')
  })
})
