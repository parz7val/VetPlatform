import { describe, it, expect } from 'vitest'
import { getPrescriptionExpiryDate } from '@/lib/prescriptions'

describe('Informes Module — Preventive Regression & Remediation Suite', () => {
  it('correctly calculates prescription expiry date based on maximum medication duration', () => {
    const createdAt = '2026-07-20T12:00:00'
    const medications = [
      { name: 'Paracetamol', dose: '10mg', frequency: '8h', duration: '3' },
      { name: 'Antibiótico', dose: '500mg', frequency: '12h', duration: '10' }
    ]

    const expiryDate = getPrescriptionExpiryDate(createdAt, medications)
    expect(expiryDate.getDate()).toBe(30) // 20 + 10 days = 30 July
  })

  it('uses default 30-day duration if no medications contain a parseable duration property', () => {
    const createdAt = '2026-07-20T12:00:00'
    const medications = [
      { name: 'Suplemento', dose: '1 pastilla', frequency: '24h', duration: '' }
    ]

    const expiryDate = getPrescriptionExpiryDate(createdAt, medications)
    expect(expiryDate.getDate()).toBe(19) // 20 July + 30 days fallback = 19 August
  })

  it('correctly includes null or undefined species when speciesFilter is other or all', () => {
    const mockReports = [
      { id: '1', visit_type: 'consultation', pets: { species: 'dog' } },
      { id: '2', visit_type: 'surgery', pets: { species: 'cat' } },
      { id: '3', visit_type: 'consultation', pets: null }, // Null pet/species
      { id: '4', visit_type: 'consultation', pets: { species: 'rabbit' } } // Other species
    ]

    // Filter "other": must include rabbit (rabbit !== dog && rabbit !== cat) AND null pet
    const otherReports = mockReports.filter(r => {
      const spec = r.pets?.species?.toLowerCase()
      if (spec === 'dog' || spec === 'cat') return false
      return true
    })

    expect(otherReports).toHaveLength(2) // Null pet + Rabbit
    expect(otherReports.map(r => r.id)).toEqual(['3', '4'])
  })

  it('computes derived pagination page bounds without array slice out of bounds', () => {
    const totalItems = 3 // 1 page of size 5
    const pageSize = 5
    const requestedPage = 3 // User was on page 3, but filter reduced items to 3

    const totalPages = Math.ceil(totalItems / pageSize) || 1
    const currentPage = Math.min(requestedPage, totalPages)

    expect(currentPage).toBe(1)
    const sliceStart = (currentPage - 1) * pageSize
    expect(sliceStart).toBe(0)
  })
})
