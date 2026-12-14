import { describe, it, expect, vi } from 'vitest'
import { getVetScopedPets } from '../pets'

function createMockSupabase(assignedPets: any[], appointmentPets: any[], pets: any[], ownerProfiles: any[]) {
  return {
    from: vi.fn((table: string) => {
      if (table === 'pets') {
        return {
          select: vi.fn(() => ({
            eq: vi.fn((col: string) => {
              if (col === 'assigned_vet_id') {
                return {
                  eq: vi.fn(() => Promise.resolve({ data: assignedPets, error: null }))
                }
              }
              return Promise.resolve({ data: pets, error: null })
            }),
            in: vi.fn((col: string, vals: any[]) => ({
              order: vi.fn(() => Promise.resolve({
                data: pets.filter(p => vals.includes(p.id)),
                error: null
              }))
            }))
          }))
        }
      }
      if (table === 'appointments') {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              not: vi.fn(() => Promise.resolve({ data: appointmentPets, error: null }))
            }))
          }))
        }
      }
      if (table === 'profiles') {
        return {
          select: vi.fn(() => ({
            in: vi.fn((col: string, vals: any[]) =>
              Promise.resolve({
                data: ownerProfiles.filter(o => vals.includes(o.id)),
                error: null
              })
            )
          }))
        }
      }
      return {}
    })
  } as any
}

describe('Pets Service — getVetScopedPets (Anti-BOLA & Hermetic Tests)', () => {
  it('returns empty array when vet has no assigned pets and no appointments', async () => {
    const supabase = createMockSupabase([], [], [], [])
    const res = await getVetScopedPets(supabase, 'vet-123')
    expect(res.pets).toEqual([])
    expect(res.vet_profile_id).toBe('vet-123')
  })

  it('filters pets correctly for assigned vet and maps owner profile', async () => {
    const mockAssigned = [{ id: 'pet-1' }]
    const mockAppts: any[] = []
    const mockPets = [
      {
        id: 'pet-1',
        owner_id: 'owner-1',
        name: 'Max',
        species: 'dog',
        breed: 'Labrador',
        birth_date: '2020-01-01',
        weight: 25,
        gender: 'male',
        microchip: '12345',
        photo_url: null,
        assigned_vet_id: 'vet-123',
        is_active: true
      }
    ]
    const mockOwners = [
      { id: 'owner-1', full_name: 'Carlos Ruiz', email: 'carlos@example.com', phone: '+56912345678', avatar_url: null }
    ]

    const supabase = createMockSupabase(mockAssigned, mockAppts, mockPets, mockOwners)
    const res = await getVetScopedPets(supabase, 'vet-123')

    expect(res.pets).toHaveLength(1)
    expect(res.pets[0].id).toBe('pet-1')
    expect(res.pets[0].name).toBe('Max')
    expect(res.pets[0].owner?.full_name).toBe('Carlos Ruiz')
  })

  it('includes pets linked via appointments even if assigned_vet_id is different', async () => {
    const mockAssigned: any[] = []
    const mockAppts = [{ pet_id: 'pet-2' }]
    const mockPets = [
      {
        id: 'pet-2',
        owner_id: 'owner-2',
        name: 'Luna',
        species: 'cat',
        breed: 'Siames',
        birth_date: '2021-05-10',
        weight: 4,
        gender: 'female',
        microchip: null,
        photo_url: null,
        assigned_vet_id: 'other-vet',
        is_active: true
      }
    ]
    const mockOwners = [
      { id: 'owner-2', full_name: 'Ana Gomez', email: 'ana@example.com', phone: null, avatar_url: null }
    ]

    const supabase = createMockSupabase(mockAssigned, mockAppts, mockPets, mockOwners)
    const res = await getVetScopedPets(supabase, 'vet-123')

    expect(res.pets).toHaveLength(1)
    expect(res.pets[0].id).toBe('pet-2')
    expect(res.pets[0].name).toBe('Luna')
    expect(res.pets[0].owner?.full_name).toBe('Ana Gomez')
  })
})
