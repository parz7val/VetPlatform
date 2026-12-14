import { describe, it, expect, vi } from 'vitest'
import { registerOwnerVaccine } from '../vaccines'

describe('Owner Vaccines Service', () => {
  it('registers vaccine when owner matches pet owner_id', async () => {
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
                  data: { id: 'rec_88', created_at: '2026-08-19' },
                  error: null,
                }),
              }),
            }),
          }
        }
        return {}
      }),
    } as any

    const result = await registerOwnerVaccine(mockSupabase, 'owner_123', {
      pet_id: 'pet_1',
      vaccine_name: 'Rabia',
    })

    expect(result).toMatchObject({
      id: 'rec_88',
      created_at: '2026-08-19',
      title: 'Rabia',
      type: 'vaccine',
    })
    expect(result?.notes).toContain('[DECLARACION_TUTOR]')
  })

  it('rejects registration if pet does not belong to owner (Anti-BOLA)', async () => {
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

    const result = await registerOwnerVaccine(mockSupabase, 'owner_123', {
      pet_id: 'pet_1',
      vaccine_name: 'Rabia',
    })

    expect(result).toBeNull()
  })
})
