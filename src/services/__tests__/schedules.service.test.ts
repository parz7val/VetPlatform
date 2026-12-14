import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mocks para Supabase Client & Admin
let mockUser: { id: string; user_metadata?: { role?: string } } | null = { id: 'vet-123', user_metadata: { role: 'veterinarian' } }
let mockProfileResponse: () => { data: unknown; error: unknown } = () => ({ data: { id: 'vet-123', role: 'veterinarian' }, error: null })
let mockScheduleSelectResponse: () => { data: unknown; error: unknown } = () => ({ data: { id: 'sched-1', vet_profile_id: 'vet-123' }, error: null })
let mockInsertResponse: () => { data: unknown; error: unknown } = () => ({ data: { id: 'sched-1', vet_profile_id: 'vet-123', day_of_week: 1, start_time: '09:00', end_time: '13:00', slot_duration: 15, is_active: true }, error: null })
let mockUpdateResponse: () => { data: unknown; error: unknown } = () => ({ data: { id: 'sched-1', vet_profile_id: 'vet-123', day_of_week: 1, start_time: '09:00', end_time: '14:00', slot_duration: 15, is_active: true }, error: null })
let mockDeleteResponse: () => { error: unknown } = () => ({ error: null })

const mockSupabase = {
  auth: {
    getUser: vi.fn(async () => ({ data: { user: mockUser }, error: null }))
  },
  from: vi.fn((table: string) => {
    if (table === 'profiles') {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => mockProfileResponse()
          })
        })
      }
    }
    if (table === 'clinic_schedules') {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => mockScheduleSelectResponse()
          })
        }),
        insert: () => ({
          select: () => ({
            single: async () => mockInsertResponse()
          })
        }),
        update: () => ({
          eq: () => ({
            select: () => ({
              single: async () => mockUpdateResponse()
            }),
            eq: () => Promise.resolve(mockUpdateResponse())
          }),
          select: () => ({
            single: async () => mockUpdateResponse()
          })
        }),
        delete: () => ({
          eq: () => Promise.resolve(mockDeleteResponse())
        })
      }
    }
    return {}
  })
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => mockSupabase)
}))

import { upsertScheduleBlock, toggleScheduleActive, deleteScheduleBlock } from '../schedules.service'

describe('Schedules Domain Service — Anti-IDOR & Transaction Unit Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = { id: 'vet-123', user_metadata: { role: 'veterinarian' } }
    mockProfileResponse = () => ({ data: { id: 'vet-123', role: 'veterinarian' }, error: null })
    mockScheduleSelectResponse = () => ({ data: { id: 'sched-1', vet_profile_id: 'vet-123', is_active: true }, error: null })
    mockInsertResponse = () => ({ data: { id: 'sched-1', vet_profile_id: 'vet-123', day_of_week: 1, start_time: '09:00', end_time: '13:00', slot_duration: 15, is_active: true }, error: null })
    mockUpdateResponse = () => ({ data: { id: 'sched-1', vet_profile_id: 'vet-123', day_of_week: 1, start_time: '09:00', end_time: '14:00', slot_duration: 15, is_active: true }, error: null })
    mockDeleteResponse = () => ({ error: null })
  })

  it('upserts a schedule block in creation mode for authenticated vet', async () => {
    const input = {
      day_of_week: 1,
      start_time: '09:00',
      end_time: '13:00',
      slot_duration: 15,
      buffer_minutes: 0,
      allowed_service_ids: null
    }

    const result = await upsertScheduleBlock(input, 'vet-123')
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.id).toBe('sched-1')
    }
  })

  it('rejects upsert if vetProfileId does not match authenticated user (Anti-IDOR)', async () => {
    const input = {
      day_of_week: 1,
      start_time: '09:00',
      end_time: '13:00',
      slot_duration: 15,
      buffer_minutes: 0,
      allowed_service_ids: null
    }

    const result = await upsertScheduleBlock(input, 'other-vet-999')
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error).toContain('Acceso denegado')
    }
  })

  it('rejects editing a schedule that belongs to another vet (Anti-IDOR on DB record)', async () => {
    mockScheduleSelectResponse = () => ({ data: { id: 'sched-1', vet_profile_id: 'attacker-vet' }, error: null })

    const input = {
      day_of_week: 1,
      start_time: '09:00',
      end_time: '13:00',
      slot_duration: 15,
      buffer_minutes: 0,
      allowed_service_ids: null
    }

    const result = await upsertScheduleBlock(input, 'vet-123', 'sched-1')
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error).toContain('Acceso denegado')
    }
  })

  it('toggles active status for owned schedule block', async () => {
    const result = await toggleScheduleActive('sched-1')
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.isActive).toBe(false) // toggled from true to false
    }
  })

  it('rejects toggle if schedule block belongs to another vet (Anti-IDOR)', async () => {
    mockScheduleSelectResponse = () => ({ data: { id: 'sched-1', vet_profile_id: 'other-vet' }, error: null })

    const result = await toggleScheduleActive('sched-1')
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error).toContain('Acceso denegado')
    }
  })

  it('deletes owned schedule block', async () => {
    const result = await deleteScheduleBlock('sched-1')
    expect(result.success).toBe(true)
  })

  it('rejects delete if schedule block belongs to another vet (Anti-IDOR)', async () => {
    mockScheduleSelectResponse = () => ({ data: { id: 'sched-1', vet_profile_id: 'other-vet' }, error: null })

    const result = await deleteScheduleBlock('sched-1')
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error).toContain('Acceso denegado')
    }
  })
})
