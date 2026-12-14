import { describe, it, expect, vi } from 'vitest'
import { getPaginatedPatients } from '../patients'

describe('Patients Service — getPaginatedPatients (Hermetic Tests)', () => {
  it('returns INVALID_PAGINATION_PARAMS for negative or non-integer page/pageSize', async () => {
    const mockSupabase = {} as any
    const res1 = await getPaginatedPatients(mockSupabase, { vetId: 'v1', page: 0, pageSize: 10 })
    expect(res1.error).toBe('INVALID_PAGINATION_PARAMS')

    const res2 = await getPaginatedPatients(mockSupabase, { vetId: 'v1', page: 1, pageSize: -5 })
    expect(res2.error).toBe('INVALID_PAGINATION_PARAMS')
  })

  it('returns empty result when vet has no active pets and no appointments', async () => {
    const mockSupabase = {
      from: vi.fn((table: string) => {
        if (table === 'pets') {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                eq: vi.fn(() => Promise.resolve({ data: [], error: null }))
              }))
            }))
          }
        }
        if (table === 'appointments') {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => Promise.resolve({ data: [], error: null }))
            }))
          }
        }
        return {}
      })
    } as any

    const res = await getPaginatedPatients(mockSupabase, { vetId: 'v1', page: 1, pageSize: 10 })
    expect(res.patients).toEqual([])
    expect(res.count).toBe(0)
    expect(res.error).toBeNull()
  })
})
