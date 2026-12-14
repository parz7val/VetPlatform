import { describe, it, expect } from 'vitest'

export function mapVetNetworkToOptions(networkItems: any[]) {
  return (networkItems ?? []).map((n: any) => ({
    id: n.vet_profile_id ?? n.id ?? n.vet_id,
    full_name: n.vet_name ?? n.full_name,
    avatar_url: n.vet_avatar_url ?? n.avatar_url,
    role: 'veterinarian' as const,
    has_availability: true
  }))
}

describe('Step4Schedule Contract & Logic', () => {
  it('correctly maps vetNetworkItem response with vet_profile_id / id to VetOption', () => {
    const mockNetworkResponse = [
      {
        vet_profile_id: 'vet_123',
        vet_name: 'Dr. House',
        vet_avatar_url: 'https://example.com/avatar.jpg'
      },
      {
        id: 'vet_456',
        full_name: 'Dr. Strange',
        avatar_url: 'https://example.com/avatar2.jpg'
      }
    ]

    const mapped = mapVetNetworkToOptions(mockNetworkResponse)

    expect(mapped[0].id).toBe('vet_123')
    expect(mapped[0].full_name).toBe('Dr. House')
    expect(mapped[1].id).toBe('vet_456')
    expect(mapped[1].full_name).toBe('Dr. Strange')
  })

  it('handles empty or undefined network response safely', () => {
    expect(mapVetNetworkToOptions([])).toEqual([])
    expect(mapVetNetworkToOptions(null as any)).toEqual([])
  })
})
