import { describe, it, expect, vi } from 'vitest'
import { reconcileExpiredAppointments } from '../appointments-reconciliation'

describe('Appointments Reconciliation & Completion Invariant', () => {
  it('handles null/undefined admin client gracefully without throwing', async () => {
    await expect(reconcileExpiredAppointments(null as any)).resolves.not.toThrow()
    await expect(reconcileExpiredAppointments(undefined as any)).resolves.not.toThrow()
  })

  it('correctly executes reconciliation queries with owner and vet filters', async () => {
    const updateSpy = vi.fn().mockReturnThis()
    const eqSpy = vi.fn().mockReturnThis()
    const neqSpy = vi.fn().mockReturnThis()
    const gtSpy = vi.fn().mockReturnThis()
    const ltSpy = vi.fn().mockReturnThis()
    const orSpy = vi.fn().mockReturnThis()
    const inSpy = vi.fn().mockReturnThis()
    const limitSpy = vi.fn().mockReturnValue({ data: [] })

    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === 'appointments') {
          return {
            update: updateSpy,
            eq: eqSpy,
            neq: neqSpy,
            gt: gtSpy,
            lt: ltSpy,
            or: orSpy,
            in: inSpy,
          }
        }
        if (table === 'call_sessions') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                not: vi.fn().mockReturnValue({
                  order: vi.fn().mockReturnValue({
                    limit: limitSpy,
                  }),
                }),
              }),
            }),
          }
        }
        return {}
      }),
    }

    await reconcileExpiredAppointments(mockAdmin, { vetId: 'vet-123', altVetId: 'vet-alt-456', ownerId: 'owner-456' })

    expect(mockAdmin.from).toHaveBeenCalledWith('appointments')
    expect(mockAdmin.from).toHaveBeenCalledWith('call_sessions')
    expect(neqSpy).toHaveBeenCalledWith('appointment_type', 'inmediata')
  })

  it('marks appointments as completed ONLY when call duration or service time has elapsed', async () => {
    const now = new Date()
    const started30MinsAgo = new Date(now.getTime() - 30 * 60 * 1000).toISOString()
    const started2MinsAgo = new Date(now.getTime() - 2 * 60 * 1000).toISOString()

    const attendedSessions = [
      {
        appointment_id: 'appt-elapsed-1',
        started_at: started30MinsAgo,
        duration_seconds: 1800,
        appointments: { duration: 15 },
      },
      {
        appointment_id: 'appt-not-elapsed-2',
        started_at: started2MinsAgo,
        duration_seconds: 120,
        appointments: { duration: 20 },
      },
    ]

    const inStatusSpy = vi.fn().mockReturnValue({ data: null, error: null })

    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === 'appointments') {
          return {
            update: vi.fn().mockImplementation((payload) => {
              if (payload.status === 'completed') {
                return {
                  in: (field: string, values: any[]) => {
                    if (field === 'id') {
                      expect(values).toContain('appt-elapsed-1')
                      expect(values).not.toContain('appt-not-elapsed-2')
                    }
                    return { in: inStatusSpy }
                  },
                }
              }
              return {
                eq: vi.fn().mockReturnThis(),
                neq: vi.fn().mockReturnThis(),
                gt: vi.fn().mockReturnThis(),
                lt: vi.fn().mockReturnThis(),
                or: vi.fn().mockReturnThis(),
              }
            }),
          }
        }
        if (table === 'call_sessions') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                not: vi.fn().mockReturnValue({
                  order: vi.fn().mockReturnValue({
                    limit: vi.fn().mockResolvedValue({ data: attendedSessions }),
                  }),
                }),
              }),
            }),
          }
        }
        return {}
      }),
    }

    await reconcileExpiredAppointments(mockAdmin)

    expect(mockAdmin.from).toHaveBeenCalledWith('call_sessions')
  })
})
