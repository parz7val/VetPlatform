import { describe, it, expect } from 'vitest'
import {
  computeVaccineRows,
  getVaccineAlerts,
  normalizeVaccineName,
  expandComboVaccine,
} from '@/lib/vaccines'
import type { RecordWithVet } from '@/types'

describe('TDD — Vaccines Engine & Synonym Normalization (Área Vacunas)', () => {
  const baseTimestamp = new Date('2026-08-06T12:00:00Z').getTime()

  it('[RED 1] normalizeVaccineName debe mapear sinónimos y variaciones con acentos a nombres canónicos', () => {
    expect(normalizeVaccineName('Antirrábica')).toBe('Rabia')
    expect(normalizeVaccineName('antirrabica')).toBe('Rabia')
    expect(normalizeVaccineName('Vacuna Rabia 1 año')).toBe('Rabia')
    expect(normalizeVaccineName('Parvo')).toBe('Parvovirus')
    expect(normalizeVaccineName('Parvovirus canino')).toBe('Parvovirus')
    expect(normalizeVaccineName('Triple viral felina')).toBe('Triple felina')
  })

  it('[RED 2] expandComboVaccine debe desglosar vacunas polivalentes (Séxtuple/DHPPI)', () => {
    const dogCombo = expandComboVaccine('Séxtuple')
    expect(dogCombo).toContain('Rabia')
    expect(dogCombo).toContain('Moquillo')
    expect(dogCombo).toContain('Parvovirus')
    expect(dogCombo).toContain('Hepatitis infecciosa')

    const singleVac = expandComboVaccine('Rabia')
    expect(singleVac).toEqual(['Rabia'])
  })

  it('[RED 3] computeVaccineRows debe computar correctamente el calendario para perros con vacunas aplicadas', () => {
    const mockRecords: RecordWithVet[] = [
      {
        id: 'rec-1',
        visit_date: '2026-08-01',
        reason: 'Vacunación',
        vaccines: [
          { name: 'Antirrábica', lot: 'LOT-999', next_date: '2027-08-01' },
          { name: 'Séxtuple', lot: 'LOT-888', next_date: '2027-08-01' },
        ],
        profiles: { full_name: 'Dr. López' },
      },
    ]

    const result = computeVaccineRows(mockRecords, 'dog', baseTimestamp)

    const rabiaRow = result.obligatory.find((r) => r.name === 'Rabia')
    expect(rabiaRow).toBeDefined()
    expect(rabiaRow?.status).toBe('active')
    expect(rabiaRow?.appliedDate).toBe('2026-08-01')

    const parvoRow = result.obligatory.find((r) => r.name === 'Parvovirus')
    expect(parvoRow).toBeDefined()
    expect(parvoRow?.status).toBe('active')
  })

  it('[RED 4] computeVaccineRows debe identificar vacunas vencidas (overdue) y próximas (upcoming)', () => {
    const mockRecords: RecordWithVet[] = [
      {
        id: 'rec-1',
        visit_date: '2025-07-01',
        reason: 'Vacunación antigua',
        vaccines: [
          { name: 'Rabia', lot: 'LOT-OLD', next_date: '2026-07-01' },
          { name: 'Moquillo', lot: 'LOT-[UP]', next_date: '2026-08-31' },
        ],
        profiles: { full_name: 'Dr. Pérez' },
      },
    ]

    const result = computeVaccineRows(mockRecords, 'dog', baseTimestamp)
    const alerts = getVaccineAlerts(result)

    expect(alerts.overdue).toHaveLength(1)
    expect(alerts.overdue[0].name).toBe('Rabia')
    expect(alerts.upcoming).toHaveLength(1)
    expect(alerts.upcoming[0].name).toBe('Moquillo')
  })

  it('[RED 5] computeVaccineRows debe preservar la atribución de origen (vet vs owner)', () => {
    const mockRecords: RecordWithVet[] = [
      {
        id: 'rec-1',
        visit_date: '2026-08-05',
        reason: 'Vacunación registrada por el tutor',
        notes: '[DECLARACION_TUTOR] Aplicada en jornada comunitaria',
        vaccines: [{ name: 'Rabia', lot: 'Tutor', next_date: '2027-08-05' }],
        profiles: { full_name: 'Tutor' },
      },
    ]

    const result = computeVaccineRows(mockRecords, 'dog', baseTimestamp)
    const rabiaRow = result.obligatory.find((r) => r.name === 'Rabia')

    expect(rabiaRow).toBeDefined()
    expect(rabiaRow?.source).toBe('owner')
  })

  it('[RED 6] computeVaccineRows debe procesar registros columnares individuales (provenientes de app movil o tutor)', () => {
    const columnarRecords: any[] = [
      {
        id: 'rec-mobile-1',
        pet_id: 'pet-1',
        vet_id: null,
        type: 'vaccine',
        title: 'Antirrábica',
        applied_date: '2026-08-01',
        next_due_date: '2027-08-01',
        lot: 'LOT-MOBILE-77',
        notes: '[DECLARACION_TUTOR] Aplicada en clinica local',
        profiles: null,
      },
    ]

    const result = computeVaccineRows(columnarRecords, 'dog', baseTimestamp)
    const rabiaRow = result.obligatory.find((r) => r.name === 'Rabia')

    expect(rabiaRow).toBeDefined()
    expect(rabiaRow?.status).toBe('active')
    expect(rabiaRow?.appliedDate).toBe('2026-08-01')
    expect(rabiaRow?.lot).toBe('LOT-MOBILE-77')
    expect(rabiaRow?.source).toBe('owner')
  })
})
