import { describe, it, expect, vi } from 'vitest'
import { getOwnerAppointmentDetail } from '../appointments'

describe('Owner Appointments Service', () => {
  it('returns appointment detail when owner matches pet owner_id', async () => {
    const mockAppt = {
      id: 'appt_1',
      appointment_date: '2026-08-20',
      pets: { name: 'Firulais', owner_id: 'owner_123', assigned_vet_id: 'vet_7' }
    }

    const mockSupabase = {
      from: vi.fn((table: string) => {
        if (table === 'appointments') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: mockAppt, error: null }),
              }),
            }),
          }
        }
        if (table === 'profiles') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: { full_name: 'Dr. House', avatar_url: null, role: 'veterinarian' },
                  error: null,
                }),
              }),
            }),
          }
        }
        if (table === 'conversations') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                limit: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'conv_55' }, error: null }),
                }),
              }),
            }),
          }
        }
        if (table === 'appointment_services') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockResolvedValue({ data: [], error: null }),
            }),
          }
        }
        return {}
      }),
    } as any

    const result = await getOwnerAppointmentDetail(mockSupabase, 'owner_123', 'appt_1')
    expect(result).not.toBeNull()
    expect(result?.id).toBe('appt_1')
    expect(result?.vet_profile?.full_name).toBe('Dr. House')
    expect(result?.conversationId).toBe('conv_55')
  })

  it('rejects with null if appointment belongs to another owner', async () => {
    const mockAppt = {
      id: 'appt_1',
      pets: { name: 'Firulais', owner_id: 'other_owner' }
    }

    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: mockAppt, error: null }),
          }),
        }),
      }),
    } as any

    const result = await getOwnerAppointmentDetail(mockSupabase, 'owner_123', 'appt_1')
    expect(result).toBeNull()
  })
})
