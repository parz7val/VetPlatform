import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockAdmin = {
  from: vi.fn((table: string) => {
    if (table === 'appointments') {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: {
                id: 'appt-456',
                owner_id: 'owner-1',
                vet_id: 'vet-1',
                is_virtual: true,
                appointment_date: '2026-07-24',
                appointment_time: '09:30:00',
                status: 'cancelled',
                cancellation_reason: 'Cancelada por el veterinario'
              },
              error: null
            })
          })
        })
      }
    }
    if (table === 'invoices') {
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => mockInvoiceResponse()
            })
          })
        }),
        update: () => ({
          eq: () => Promise.resolve({ data: null, error: null })
        })
      }
    }
    if (table === 'payments') {
      return {
        select: () => ({
          eq: () => ({
            eq: () => Promise.resolve(mockPaymentsResponse())
          })
        }),
        update: () => ({
          eq: () => Promise.resolve({ data: null, error: null })
        })
      }
    }
    return {}
  })
}

let mockInvoiceResponse: () => { data: unknown; error: unknown } = () => ({ data: null, error: null })
let mockPaymentsResponse: () => { data: unknown[]; error: unknown } = () => ({ data: [], error: null })

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => mockAdmin)
}))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(() => mockAdmin)
}))

import { processAppointmentRefund } from '../billing'

describe('Refund Policy & Process — Service Unit Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns refunded: false when no paid invoice exists for appointment', async () => {
    mockInvoiceResponse = () => ({ data: null, error: null })
    mockPaymentsResponse = () => ({ data: [], error: null })

    const result = await processAppointmentRefund('appt-123')
    expect(result.success).toBe(true)
    expect(result.refunded).toBe(false)
    expect(result.message).toContain('No hay factura pagada')
    expect(result.audit).toBeDefined()
    expect(result.audit?.appointment_id).toBe('appt-123')
  })

  it('updates invoice and payments to refunded when paid invoice and tester-bypass payment exist', async () => {
    mockInvoiceResponse = () => ({ data: { id: 'inv-1', vet_id: 'vet-1', status: 'paid', total: 50 }, error: null })
    mockPaymentsResponse = () => ({ data: [{ id: 'p-1', amount: 50, gateway_reference_id: 'tester-bypass', status: 'completed' }], error: null })

    const result = await processAppointmentRefund('appt-456', 'Cancelación por tutor a tiempo')
    expect(result.success).toBe(true)
    expect(result.refunded).toBe(true)
    expect(result.status).toBe('refunded')
    expect(result.message).toContain('Reembolso procesado exitosamente')
    expect(result.audit?.is_virtual).toBe(true)
  })

  it('sets status to refund_failed and returns audit trace when Stripe secret is missing or Stripe fails', async () => {
    mockInvoiceResponse = () => ({ data: { id: 'inv-2', vet_id: 'vet-1', status: 'paid', total: 45 }, error: null })
    mockPaymentsResponse = () => ({ data: [{ id: 'p-2', amount: 45, gateway_reference_id: 'pi_stripe_123', status: 'completed' }], error: null })

    const result = await processAppointmentRefund('appt-456', 'Cancelada por el veterinario')
    expect(result.success).toBe(false)
    expect(result.refunded).toBe(false)
    expect(result.status).toBe('refund_failed')
    expect(result.message).toContain('No se pudo completar el reembolso')
    expect(result.audit).toBeDefined()
    expect(result.audit?.scheduled_time).toBe('2026-07-24T09:30')
  })
})
