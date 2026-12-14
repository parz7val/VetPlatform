import { describe, it, expect, vi, beforeEach } from 'vitest'
import { checkAppointmentOverlaps } from '../overlaps.service'
import * as supabaseAdminModule from '@/lib/supabase/admin'

describe('checkAppointmentOverlaps — Logic & Expiration Unit Tests', () => {
  let mockExistingAppts: any[] = []

  beforeEach(() => {
    vi.clearAllMocks()
    mockExistingAppts = []

    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === 'clinic_schedules') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    limit: vi.fn().mockReturnValue({
                      maybeSingle: vi.fn().mockResolvedValue({ data: { buffer_minutes: 0 }, error: null }),
                    }),
                    maybeSingle: vi.fn().mockResolvedValue({ data: { buffer_minutes: 0 }, error: null }),
                  }),
                }),
              }),
            }),
          }
        }
        if (table === 'appointments') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                in: vi.fn().mockReturnValue({
                  neq: vi.fn().mockImplementation(() => Promise.resolve({ data: mockExistingAppts, error: null })),
                  then: (resolve: any) => Promise.resolve({ data: mockExistingAppts, error: null }).then(resolve),
                }),
              }),
            }),
          }
        }
        return {}
      }),
    }

    vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockAdmin as any)
  })

  it('detecta solapamiento cuando existe una cita confirmed en el mismo horario', async () => {
    mockExistingAppts = [
      {
        id: 'appt-1',
        vet_id: 'vet-123',
        owner_id: 'other-owner',
        pet_id: 'other-pet',
        appointment_time: '10:00:00',
        duration: 30,
        status: 'confirmed',
        created_at: new Date().toISOString(),
        appointment_services: [],
      },
    ]

    const result = await checkAppointmentOverlaps(
      {} as any,
      'my-owner',
      'my-pet',
      'vet-123',
      '2026-09-25',
      '10:15',
      30
    )

    expect(result.hasOverlap).toBe(true)
    expect(result.reason).toContain('El horario seleccionado ya no está disponible')
  })

  it('detecta solapamiento cuando existe una reserva pending reciente (<30 min)', async () => {
    mockExistingAppts = [
      {
        id: 'appt-recent-pending',
        vet_id: 'vet-123',
        owner_id: 'other-owner',
        pet_id: 'other-pet',
        appointment_time: '11:00:00',
        duration: 30,
        status: 'pending',
        created_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(), // 10 min ago
        appointment_services: [],
      },
    ]

    const result = await checkAppointmentOverlaps(
      {} as any,
      'my-owner',
      'my-pet',
      'vet-123',
      '2026-09-25',
      '11:00',
      30
    )

    expect(result.hasOverlap).toBe(true)
  })

  it('ignora citas pending abandonadas (>30 min) y libera el turno', async () => {
    mockExistingAppts = [
      {
        id: 'appt-abandoned-pending',
        vet_id: 'vet-123',
        owner_id: 'abandoned-owner',
        pet_id: 'abandoned-pet',
        appointment_time: '12:00:00',
        duration: 30,
        status: 'pending',
        created_at: new Date(Date.now() - 45 * 60 * 1000).toISOString(), // 45 min ago
        appointment_services: [],
      },
    ]

    const result = await checkAppointmentOverlaps(
      {} as any,
      'my-owner',
      'my-pet',
      'vet-123',
      '2026-09-25',
      '12:00',
      30
    )

    expect(result.hasOverlap).toBe(false)
  })
})
