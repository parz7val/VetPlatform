import { describe, it, expect } from 'vitest'
import {
  formatDate,
  getAgeLabel,
  calculateVitalsHistory,
  calculateWeightTrend,
  evaluateVitalsStatus,
  generateDynamicAlerts,
} from './vitals-calculator'

describe('Pet Profile — Vitals & Alert Pure Calculations', () => {
  describe('formatDate', () => {
    it('formats ISO date strings correctly to es-ES format', () => {
      const formatted = formatDate('2026-04-15')
      expect(formatted).toContain('15')
      expect(formatted).toContain('2026')
    })

    it('returns raw string if date is invalid', () => {
      expect(formatDate('invalid-date')).toBe('invalid-date')
    })
  })

  describe('calculateVitalsHistory', () => {
    it('returns empty array if records array is empty', () => {
      const history = calculateVitalsHistory([])
      expect(history.length).toBe(0)
    })
  })

  describe('getAgeLabel', () => {
    it('returns age in months if under 12 months', () => {
      const now = new Date('2026-06-01T12:00:00')
      const birth = '2026-01-01'
      expect(getAgeLabel(birth, now)).toBe('5 meses')
    })

    it('returns age in years if 12 months or older', () => {
      const now = new Date('2026-06-01T12:00:00')
      const birth = '2023-06-01'
      expect(getAgeLabel(birth, now)).toBe('3 años')
    })
  })

  describe('calculateWeightTrend', () => {
    it('calculates positive weight increase trend', () => {
      const history = [
        { date: '2026-04-15', weight: 28.4 },
        { date: '2026-04-02', weight: 28.1 }
      ] as any[]
      const trend = calculateWeightTrend(history)
      expect(trend).not.toBeNull()
      if (trend) {
        expect(trend.isIncrease).toBe(true)
        expect(trend.label).toBe('+0.3 kg')
      }
    })

    it('calculates negative weight decrease trend', () => {
      const history = [
        { date: '2026-04-15', weight: 27.5 },
        { date: '2026-04-02', weight: 28.0 }
      ] as any[]
      const trend = calculateWeightTrend(history)
      expect(trend).not.toBeNull()
      if (trend) {
        expect(trend.isDecrease).toBe(true)
        expect(trend.label).toBe('-0.5 kg')
      }
    })
  })

  describe('evaluateVitalsStatus', () => {
    it('evaluates normal dog vitals', () => {
      const status = evaluateVitalsStatus({ temperature: 38.2, heart_rate: 80, respiratory_rate: 22 }, 'dog')
      expect(status.temp.label).toBe('Normal')
      expect(status.fc.label).toBe('Normal')
      expect(status.fr.label).toBe('Normal')
    })

    it('detects fever and tachycardia in dogs', () => {
      const status = evaluateVitalsStatus({ temperature: 39.8, heart_rate: 160, respiratory_rate: 35 }, 'dog')
      expect(status.temp.label).toBe('Fiebre')
      expect(status.fc.label).toBe('Taqui.')
      expect(status.fr.label).toBe('Alta')
    })
  })

  describe('generateDynamicAlerts', () => {
    it('generates overdue vaccine alerts', () => {
      const mockVaccineRows = {
        obligatory: [
          { name: 'Rabia', status: 'overdue', nextDate: '2026-01-01' }
        ],
        recommended: []
      } as any

      const alerts = generateDynamicAlerts(mockVaccineRows, [], Date.now())
      const rabiaAlert = alerts.find(a => a.id === 'vac-overdue-Rabia')
      expect(rabiaAlert).toBeDefined()
      expect(rabiaAlert?.severity).toBe('danger')
    })
  })
})
