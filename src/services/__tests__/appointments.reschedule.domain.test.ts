import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock dependencies before importing service
vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn()
}))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn()
}))

import { createClient } from '@/lib/supabase/server'
import {
  proposeRescheduleAppointment,
  respondRescheduleProposal
} from '../appointments.service'

describe('Appointments Service — Reschedule Proposal Domain Unit Tests', () => {
  const mockUser = { id: 'user-vet-123', email: 'vet@example.com' }
  const mockProfile = { id: 'prof-vet-123', role: 'veterinarian' }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('proposeRescheduleAppointment', () => {
    it('returns error if user is not authenticated', async () => {
      const mockSupabase = {
        auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) }
      }
      vi.mocked(createClient).mockResolvedValue(mockSupabase as any)

      const res = await proposeRescheduleAppointment('appt-1', '2026-09-01', '10:00')
      expect(res.success).toBe(false)
      expect(res.error).toBe('No autorizado')
    })

    it('rejects past proposed date/time', async () => {
      const mockSupabase = {
        auth: { getUser: vi.fn().mockResolvedValue({ data: { user: mockUser } }) },
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: mockProfile })
            })
          })
        })
      }
      vi.mocked(createClient).mockResolvedValue(mockSupabase as any)

      const res = await proposeRescheduleAppointment('appt-1', '2020-01-01', '10:00')
      expect(res.success).toBe(false)
      expect(res.error).toBe('La fecha propuesta debe ser futura')
    })

    it('returns error if appointment is not found', async () => {
      const mockSupabase = {
        auth: { getUser: vi.fn().mockResolvedValue({ data: { user: mockUser } }) },
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: mockProfile }),
              maybeSingle: vi.fn().mockResolvedValue({ data: null })
            })
          })
        })
      }
      vi.mocked(createClient).mockResolvedValue(mockSupabase as any)

      const res = await proposeRescheduleAppointment('appt-999', '2028-12-01', '14:00')
      expect(res.success).toBe(false)
      expect(res.error).toBe('Cita no encontrada')
    })

    it('prevents unauthorized user from proposing reschedule (Anti-IDOR)', async () => {
      const appt = {
        id: 'appt-1',
        owner_id: 'prof-owner-other',
        vet_id: 'prof-vet-other',
        status: 'confirmed',
        appointment_type: 'programada'
      }

      const mockSupabase = {
        auth: { getUser: vi.fn().mockResolvedValue({ data: { user: mockUser } }) },
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: mockProfile }),
              maybeSingle: vi.fn().mockResolvedValue({ data: appt })
            })
          })
        })
      }
      vi.mocked(createClient).mockResolvedValue(mockSupabase as any)

      const res = await proposeRescheduleAppointment('appt-1', '2028-12-01', '14:00')
      expect(res.success).toBe(false)
      expect(res.error).toBe('Sin permisos sobre esta cita')
    })

    it('rejects reschedule proposals on terminal status appointments (e.g. cancelled)', async () => {
      const cancelledAppt = {
        id: 'appt-1',
        owner_id: 'prof-owner-123',
        vet_id: mockProfile.id,
        status: 'cancelled',
        appointment_type: 'programada'
      }

      const mockSupabase = {
        auth: { getUser: vi.fn().mockResolvedValue({ data: { user: mockUser } }) },
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: mockProfile }),
              maybeSingle: vi.fn().mockResolvedValue({ data: cancelledAppt })
            })
          })
        })
      }
      vi.mocked(createClient).mockResolvedValue(mockSupabase as any)

      const res = await proposeRescheduleAppointment('appt-1', '2028-12-01', '14:00')
      expect(res.success).toBe(false)
      expect(res.error).toBe('Esta cita no admite propuesta de reprogramación en su estado actual')
    })

    it('successfully proposes reschedule for authorized vet', async () => {
      const validAppt = {
        id: 'appt-1',
        owner_id: 'prof-owner-123',
        vet_id: mockProfile.id,
        status: 'confirmed',
        appointment_type: 'programada'
      }

      const updateMock = vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null })
      })

      const mockSupabase = {
        auth: { getUser: vi.fn().mockResolvedValue({ data: { user: mockUser } }) },
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: mockProfile }),
              maybeSingle: vi.fn().mockResolvedValue({ data: validAppt })
            })
          }),
          update: updateMock
        })
      }
      vi.mocked(createClient).mockResolvedValue(mockSupabase as any)

      const res = await proposeRescheduleAppointment('appt-1', '2028-12-01', '14:00', 'Motivo prueba')
      expect(res.success).toBe(true)
      expect(updateMock).toHaveBeenCalledWith(expect.objectContaining({
        proposed_appointment_time: '2028-12-01T14:00:00',
        previous_status: 'confirmed',
        reschedule_requested_by: 'vet',
        reschedule_reason: 'Motivo prueba',
        status: 'reschedule_pending'
      }))
    })
  })

  describe('respondRescheduleProposal', () => {
    it('executes accept_reschedule_proposal RPC on approval', async () => {
      const rpcMock = vi.fn().mockResolvedValue({ data: { success: true }, error: null })
      const mockSupabase = {
        auth: { getUser: vi.fn().mockResolvedValue({ data: { user: mockUser } }) },
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: mockProfile })
            })
          })
        }),
        rpc: rpcMock
      }
      vi.mocked(createClient).mockResolvedValue(mockSupabase as any)

      const res = await respondRescheduleProposal('appt-1', true)
      expect(res.success).toBe(true)
      expect(rpcMock).toHaveBeenCalledWith('accept_reschedule_proposal', {
        p_appointment_id: 'appt-1',
        p_user_id: mockProfile.id
      })
    })

    it('executes reject_reschedule_proposal RPC on rejection', async () => {
      const rpcMock = vi.fn().mockResolvedValue({ data: { success: true }, error: null })
      const mockSupabase = {
        auth: { getUser: vi.fn().mockResolvedValue({ data: { user: mockUser } }) },
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: mockProfile })
            })
          })
        }),
        rpc: rpcMock
      }
      vi.mocked(createClient).mockResolvedValue(mockSupabase as any)

      const res = await respondRescheduleProposal('appt-1', false)
      expect(res.success).toBe(true)
      expect(rpcMock).toHaveBeenCalledWith('reject_reschedule_proposal', {
        p_appointment_id: 'appt-1',
        p_user_id: mockProfile.id
      })
    })

    it('handles RPC collision error response gracefully', async () => {
      const rpcMock = vi.fn().mockResolvedValue({
        data: { success: false, error: 'El nuevo horario propuesto ya fue ocupado por otra cita.' },
        error: null
      })
      const mockSupabase = {
        auth: { getUser: vi.fn().mockResolvedValue({ data: { user: mockUser } }) },
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: mockProfile })
            })
          })
        }),
        rpc: rpcMock
      }
      vi.mocked(createClient).mockResolvedValue(mockSupabase as any)

      const res = await respondRescheduleProposal('appt-1', true)
      expect(res.success).toBe(false)
      expect(res.error).toBe('El nuevo horario propuesto ya fue ocupado por otra cita.')
    })
  })
})
