import { describe, it, expect } from 'vitest'
import { parseDraft } from '../schema'
import { draftToInformesPayload } from '../mapper'

describe('TDD Audit: Consultation Draft & Clinical Reports Logic', () => {
  describe('Vital Extraction Unit Parser (normVital)', () => {
    it('parses pure numeric string vitals', () => {
      const json = JSON.stringify({
        visit_type: 'consultation',
        reason: 'Consulta general',
        exam: {
          weight: '12.5',
          temperature: '38.5',
          heart_rate: '110',
          respiratory_rate: '24'
        }
      })
      const result = parseDraft(json)
      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.draft.exam.weight).toBe('12.5')
        expect(result.draft.exam.temperature).toBe('38.5')
        expect(result.draft.exam.heart_rate).toBe('110')
        expect(result.draft.exam.respiratory_rate).toBe('24')
      }
    })

    it('extracts numbers correctly when LLM includes units (e.g. "12.5 kg", "38.5 °C")', () => {
      const json = JSON.stringify({
        visit_type: 'consultation',
        reason: 'Chequeo',
        exam: {
          weight: '12.5 kg',
          temperature: '38.5 °C',
          heart_rate: '110 bpm',
          respiratory_rate: '24 rpm'
        }
      })
      const result = parseDraft(json)
      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.draft.exam.weight).toBe('12.5')
        expect(result.draft.exam.temperature).toBe('38.5')
        expect(result.draft.exam.heart_rate).toBe('110')
        expect(result.draft.exam.respiratory_rate).toBe('24')
      }
    })

    it('discards out-of-range hallucinated numbers (e.g. temperature 380 °C) while preserving unvalidated raw input', () => {
      const json = JSON.stringify({
        visit_type: 'consultation',
        reason: 'Fiebre',
        exam: {
          temperature: '380 °C'
        }
      })
      const result = parseDraft(json)
      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.draft.exam.temperature).toBe('')
        expect(result.draft.exam.unvalidated_raw?.temperature).toBe('380 °C')
        expect(result.warnings.some(w => w.includes('fuera de rango'))).toBe(true)
      }
    })
  })

  describe('Draft to Informes Payload Mapping', () => {
    it('requires non-empty reason for visit', () => {
      const draft = {
        visit_type: 'consultation' as const,
        reason: '   ',
        diagnosis: 'Sano',
        prognosis: null,
        treatment: null,
        notes: null,
        next_visit: null,
        exam: {
          weight: '5', temperature: '38.2', heart_rate: '', respiratory_rate: '',
          general_state: '', mucous: '', hydration: '', lymph_nodes: '',
          cardiovascular: 'Normal', respiratory: 'Normal', digestive: '', musculoskeletal: '', skin: '', other: ''
        },
        medications: [],
        vaccines: []
      }

      const res = draftToInformesPayload(draft, { pet_id: 'pet-123', visit_date: '2026-08-05' })
      expect(res.ok).toBe(false)
      if (!res.ok) {
        expect(res.error).toContain('motivo de consulta')
      }
    })
  })
})
