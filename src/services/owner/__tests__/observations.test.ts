import { describe, it, expect, vi } from 'vitest'
import { createOwnerObservation } from '../observations'

describe('Owner Observations Service', () => {
  it('creates observation when owner matches pet owner_id', async () => {
    const mockSupabase = {
      from: vi.fn((table: string) => {
        if (table === 'pets') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: { id: 'pet_1', owner_id: 'owner_123' },
                  error: null,
                }),
              }),
            }),
          }
        }
        if (table === 'medical_records') {
          return {
            insert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: { id: 'obs_10', created_at: '2026-08-19' },
                  error: null,
                }),
              }),
            }),
          }
        }
        return {}
      }),
    } as any

    const result = await createOwnerObservation(mockSupabase, 'owner_123', 'pet_1', 'Comió poco hoy')
    expect(result).toEqual({ id: 'obs_10', created_at: '2026-08-19' })
  })

  it('rejects with null if pet does not belong to owner', async () => {
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: { id: 'pet_1', owner_id: 'other_owner' },
              error: null,
            }),
          }),
        }),
      }),
    } as any

    const result = await createOwnerObservation(mockSupabase, 'owner_123', 'pet_1', 'Comió poco hoy')
    expect(result).toBeNull()
  })
})
