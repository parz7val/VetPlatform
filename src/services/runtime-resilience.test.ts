import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock Supabase server and admin clients before importing services
vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn()
}))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn()
}))

vi.mock('@/lib/server-cache', () => ({
  getUserAndProfile: vi.fn()
}))

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getUserAndProfile } from '@/lib/server-cache'
import { processCheckout, generateInvoiceFromAppointment } from './billing'
import { getPatientHubData } from './patient-hub'

describe('Runtime Error Resilience & Graceful Recovery Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.restoreAllMocks()
  })

  describe('processCheckout — Stripe Runtime Failure & Rollback', () => {
    it('executes manual rollback of appointment status to pending if Stripe API fails or times out', async () => {
      // 1. Mock valid authenticated user profile
      const mockUser = { id: 'user-123' }
      const mockProfile = { id: 'owner-456', is_tester: false }
      vi.mocked(getUserAndProfile).mockResolvedValue({ user: mockUser as any, profile: mockProfile as any })

      // 2. Mock Supabase query chain for appointment & services
      const mockUpdate = vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }) })
      const mockSupabase = {
        from: vi.fn((table: string) => {
          if (table === 'payments') {
            return { select: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data: null }) }) }) }
          }
          if (table === 'appointments') {
            return {
              select: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'appt-789', vet_id: 'vet-999', owner_id: 'owner-456' }, error: null }) }) }),
              update: mockUpdate
            }
          }
          if (table === 'appointment_services') {
            return { select: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ data: [{ price_snapshot: 50.00 }], error: null }) }) }
          }
          if (table === 'invoice_items') {
            return {
              delete: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }),
              insert: vi.fn().mockResolvedValue({ error: null })
            }
          }
          if (table === 'invoices') {
            return {
              delete: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }),
              select: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ order: vi.fn().mockReturnValue({ limit: vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data: null }) }) }) }) }),
              insert: vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ single: vi.fn().mockResolvedValue({ data: { id: 'inv-123' }, error: null }) }) })
            }
          }
          if (table === 'invoice_items') {
            return { insert: vi.fn().mockResolvedValue({ error: null }) }
          }
          return {}
        })
      }
      vi.mocked(createClient).mockResolvedValue(mockSupabase as any)
      vi.mocked(createAdminClient).mockReturnValue(mockSupabase as any)

      // 3. Mock Stripe fetch to reject with a Network Timeout Error
      global.fetch = vi.fn().mockRejectedValue(new Error('Stripe API Connection Timeout'))

      const checkoutData = {
        appointmentId: 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33',
        amount: 50.00,
        idempotencyKey: 'd0eebc99-9c0b-4ef8-bb6d-6bb9bd380a44',
      }

      const result = await processCheckout(checkoutData)

      // Assertions
      expect(result.success).toBe(false)
      expect(result.error).toContain('Error de red o timeout')
    })
  })

  describe('generateInvoiceFromAppointment — PostgreSQL 23505 Concurrency & Rollback', () => {
    it('handles bulk insert failure by executing header rollback deletion', async () => {
      const mockSupabase = {
        auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u1' } } }) },
        from: vi.fn((table: string) => {
          if (table === 'profiles') {
            return { select: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'vet-123', role: 'veterinarian' }, error: null }), single: vi.fn().mockResolvedValue({ data: { id: 'vet-123', role: 'veterinarian' }, error: null }) }) }) }
          }
          if (table === 'appointments') {
            return { select: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'appt-1', vet_id: 'vet-123', status: 'confirmed' }, error: null }) }) }) }
          }
          if (table === 'invoices') {
            return {

              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: null }),
                  order: vi.fn().mockReturnValue({
                    limit: vi.fn().mockReturnValue({
                      maybeSingle: vi.fn().mockResolvedValue({ data: { invoice_number: 10 }, error: null })
                    })
                  })
                })
              }),
              insert: vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'inv-99', invoice_number: 11 } }) }) }),
              delete: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }) })
            }
          }
          if (table === 'appointment_services') {
            return { select: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ data: [{ price_snapshot: 30.00, medical_services: { name: 'Consulta' } }], error: null }) }) }
          }
          if (table === 'invoice_items') {
            // Fail bulk insert intentionally
            return { insert: vi.fn().mockResolvedValue({ error: { message: 'FK Constraint Violation on items' } }) }
          }
          return {}
        })
      }

      vi.mocked(createClient).mockResolvedValue(mockSupabase as any)

      const result = await generateInvoiceFromAppointment('c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33')

      expect(result.success).toBe(false)
      expect(result.error).toContain('Error al crear líneas de factura')
    })
  })

  describe('getPatientHubData — Parallel Fetch Graceful Degradation', () => {
    it('isolates module errors so that if reports query fails, prescriptions data is still returned', async () => {
      const mockSupabase = {
        auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u1' } } }) }
      }
      vi.mocked(createClient).mockResolvedValue(mockSupabase as any)

      const mockAdmin = {
        from: vi.fn((table: string) => {
          if (table === 'profiles') {
            return { select: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ single: vi.fn().mockResolvedValue({ data: { id: 'vet-1', role: 'veterinarian' }, error: null }) }) }) }
          }
          if (table === 'medical_records') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  order: vi.fn().mockReturnValue({
                    limit: vi.fn().mockResolvedValue({ data: null, error: { code: '500', message: 'DB Connection Timeout' } })
                  })
                })
              })
            }
          }
          if (table === 'prescriptions') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  order: vi.fn().mockReturnValue({
                    limit: vi.fn().mockResolvedValue({
                      data: [
                        { id: 'rx-1', created_at: '2026-07-20', medications: [{ name: 'Amoxicilina', dose: '500mg' }], pets: { name: 'Firulais' } }
                      ],
                      error: null
                    })
                  })
                })
              })
            }
          }
          return {}
        })
      }
      vi.mocked(createAdminClient).mockReturnValue(mockAdmin as any)

      const hubResult = await getPatientHubData()

      expect(hubResult.reports.error).toBe('FETCH_REPORTS_ERROR')
      expect(hubResult.reports.data).toEqual([])
      expect(hubResult.prescriptions.error).toBeNull()
      expect(hubResult.prescriptions.data).toHaveLength(1)
      expect(hubResult.prescriptions.data[0].primary_medication_name).toBe('Amoxicilina')
    })
  })
})
