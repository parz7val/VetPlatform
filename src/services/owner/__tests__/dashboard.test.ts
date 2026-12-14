import { describe, it, expect } from 'vitest'
import { calculateVetRatings } from '../dashboard'

describe('Owner Dashboard Service — calculateVetRatings', () => {
  it('calculates average rating correctly for vets with ratings', () => {
    const vetProfiles = [
      { id: 'vet_1', full_name: 'Dr. House', avatar_url: null },
      { id: 'vet_2', full_name: 'Dr. Strange', avatar_url: null },
    ]

    const ratings = [
      { appointment_id: 'appt_101', rating: 5 },
      { appointment_id: 'appt_102', rating: 3 },
    ]

    const appointments = [
      { id: 'appt_101', vet_id: 'vet_1' },
      { id: 'appt_102', vet_id: 'vet_1' },
      { id: 'appt_103', vet_id: 'vet_2' }, // no rating
    ]

    const result = calculateVetRatings(vetProfiles, ratings, appointments)

    expect(result).toHaveLength(2)

    const vet1 = result.find(v => v.id === 'vet_1')
    expect(vet1?.rating.average).toBe(4) // (5 + 3) / 2
    expect(vet1?.rating.count).toBe(2)

    const vet2 = result.find(v => v.id === 'vet_2')
    expect(vet2?.rating.average).toBe(0)
    expect(vet2?.rating.count).toBe(0)
  })

  it('returns 0 rating for vets without any completed rated appointments', () => {
    const vetProfiles = [{ id: 'vet_1', full_name: 'Dr. House', avatar_url: null }]
    const result = calculateVetRatings(vetProfiles, [], [])
    expect(result[0].rating.average).toBe(0)
    expect(result[0].rating.count).toBe(0)
  })
})
