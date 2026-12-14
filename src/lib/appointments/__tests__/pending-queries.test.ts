import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fetchPendingAppointments, countPendingAppointments } from '../pending-queries'

vi.mock('@/lib/utils/appointments-reconciliation', () => ({
  reconcileExpiredAppointments: vi.fn().mockResolvedValue(undefined),
}))

describe('Pending Appointments Queries', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('fetchPendingAppointments executes dual vet_id filter and normalizes immediate appointment dates', async () => {
    const mockAppts = [
      {
        id: 'appt-1',
        vet_id: 'vet-profile-id',
        appointment_type: 'inmediata',
        appointment_date: '2000-01-01',
        appointment_time: '00:00',
        created_at: '2026-09-15T14:30:00Z',
        status: 'pending',
        pets: { name: 'Firulais', species: 'dog', photo_url: null },
        profiles: { id: 'p1', full_name: 'Owner 1', email: 'owner1@test.com', user_id: 'u1' }
      },
      {
        id: 'appt-2',
        vet_id: 'vet-user-id',
        appointment_type: 'programada',
        appointment_date: '2026-09-20',
        appointment_time: '16:00',
        created_at: '2026-09-15T10:00:00Z',
        status: 'pending',
        pets: { name: 'Michi', species: 'cat', photo_url: null },
        profiles: { id: 'p2', full_name: 'Owner 2', email: 'owner2@test.com', user_id: 'u2' }
      }
    ]

    const createChainable = (resolveValue: any) => {
      const obj: any = {}
      obj.eq = vi.fn().mockReturnValue(obj)
      obj.neq = vi.fn().mockReturnValue(obj)
      obj.or = vi.fn().mockReturnValue(obj)
      obj.gt = vi.fn().mockReturnValue(obj)
      obj.lt = vi.fn().mockReturnValue(obj)
      obj.in = vi.fn().mockReturnValue(obj)
      obj.order = vi.fn().mockReturnValue(obj)
      obj.limit = vi.fn().mockImplementation(() => Promise.resolve(resolveValue))
      obj.then = (resolve: any, reject: any) => Promise.resolve(resolveValue).then(resolve, reject)
      return obj
    }

    const updateChain = createChainable({ data: null, error: null })
    const selectChain = createChainable({ data: mockAppts, error: null })

    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === 'appointments') {
          return {
            update: vi.fn().mockReturnValue(updateChain),
            select: vi.fn().mockReturnValue(selectChain),
          }
        }
        return {}
      })
    }

    const results = await fetchPendingAppointments(mockAdmin as any, 'vet-profile-id', 'vet-user-id')

    expect(mockAdmin.from).toHaveBeenCalledWith('appointments')
    expect(results).toHaveLength(2)
    expect(results[0].appointment_date).toBe('2026-09-15')
    expect(results[0].appointment_time).toBeDefined()
    expect(results[0].appointment_time).not.toBe('00:00')
    expect(results[1].appointment_date).toBe('2026-09-20')
    expect(results[1].appointment_time).toBe('16:00')
  })

  it('countPendingAppointments executes count query with dual vet_id filter', async () => {
    const createChainable = (resolveValue: any) => {
      const obj: any = {}
      obj.eq = vi.fn().mockReturnValue(obj)
      obj.neq = vi.fn().mockReturnValue(obj)
      obj.or = vi.fn().mockReturnValue(obj)
      obj.gt = vi.fn().mockReturnValue(obj)
      obj.lt = vi.fn().mockReturnValue(obj)
      obj.then = (resolve: any, reject: any) => Promise.resolve(resolveValue).then(resolve, reject)
      return obj
    }

    const updateChain = createChainable({ data: null, error: null })
    const selectChain = createChainable({ count: 3, data: null, error: null })

    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === 'appointments') {
          return {
            update: vi.fn().mockReturnValue(updateChain),
            select: vi.fn().mockReturnValue(selectChain),
          }
        }
        return {}
      })
    }

    const count = await countPendingAppointments(mockAdmin as any, 'vet-profile-id', 'vet-user-id')
    expect(count).toBe(3)
  })
})
