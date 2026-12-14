import { describe, it, expect, vi } from 'vitest'
import { getOwnerPets, createOwnerPet } from '../pets'

describe('Owner Pets Service', () => {
  it('returns pets owned by the owner_id', async () => {
    const mockPets = [
      { id: 'pet_1', name: 'Firulais', species: 'dog', owner_id: 'owner_123' },
      { id: 'pet_2', name: 'Michi', species: 'cat', owner_id: 'owner_123' },
    ]

    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            order: vi.fn().mockResolvedValue({ data: mockPets, error: null }),
          }),
        }),
      }),
    } as any

    const result = await getOwnerPets(mockSupabase, 'owner_123')
    expect(result).toHaveLength(2)
    expect(result[0].name).toBe('Firulais')
    expect(mockSupabase.from).toHaveBeenCalledWith('pets')
  })

  it('returns empty array when query fails or ownerId is missing', async () => {
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            order: vi.fn().mockResolvedValue({ data: null, error: { message: 'DB Error' } }),
          }),
        }),
      }),
    } as any

    const result = await getOwnerPets(mockSupabase, 'owner_123')
    expect(result).toEqual([])

    const noOwnerResult = await getOwnerPets(mockSupabase, '')
    expect(noOwnerResult).toEqual([])
  })

  it('creates pet successfully for owner', async () => {
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: { id: 'new_pet_99' }, error: null }),
          }),
        }),
      }),
    } as any

    const input = { name: 'Rex', species: 'dog' }
    const result = await createOwnerPet(mockSupabase, 'owner_123', input)
    expect(result).toEqual({ pet_id: 'new_pet_99' })
  })
})
