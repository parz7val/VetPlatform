import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import * as supabaseAdminModule from '@/lib/supabase/admin'

const constructEventMock = vi.fn()

vi.mock('stripe', () => {
  return {
    default: class MockStripe {
      webhooks = {
        constructEvent: constructEventMock,
      }
    },
  }
})

describe.skip('Stripe Payments Webhook — Integration Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    constructEventMock.mockReset()
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_secret_12345'
    process.env.STRIPE_SECRET_KEY = 'sk_test_12345'
  })

  it('Rechaza peticiones sin firma stripe-signature con 401', async () => {
    const { POST } = await import('../route')
    const req = new NextRequest('http://localhost:3000/api/webhooks/payments', {
      method: 'POST',
      body: JSON.stringify({ type: 'checkout.session.completed' }),
    })

    const res = await POST(req)
    expect(res.status).toBe(401)
    const json = await res.json()
    expect(json.error).toContain('Falta la firma')
  })

  it('Rechaza firmas HMAC inválidas con 400', async () => {
    constructEventMock.mockImplementation(() => {
      throw new Error('Invalid signature')
    })

    const { POST } = await import('../route')
    const req = new NextRequest('http://localhost:3000/api/webhooks/payments', {
      method: 'POST',
      body: JSON.stringify({ type: 'checkout.session.completed' }),
      headers: {
        'stripe-signature': 't=1234,v1=invalid_signature',
      },
    })

    const res = await POST(req)
    expect(res.status).toBe(400)
    const json = await res.json()
    expect(json.error).toContain('Firma de Webhook no válida')
  })

  it('Procesa checkout.session.completed para citas confirmando cita, factura y pago', async () => {
    const mockEvent = {
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'pi_test_123',
          metadata: { appointment_id: 'appt-uuid-123' },
          amount_total: 3000,
        },
      },
    }

    constructEventMock.mockReturnValue(mockEvent)

    const updateMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ error: null }),
    })
    const selectInvoiceMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'inv-uuid-123' }, error: null }),
        }),
      }),
    })
    const selectAppointmentMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        maybeSingle: vi.fn().mockResolvedValue({
          data: { id: 'appt-uuid-123', status: 'pending', vet_id: 'vet-uuid-123', owner_id: 'owner-uuid-123' },
          error: null,
        }),
      }),
    })

    const upsertMock = vi.fn().mockResolvedValue({ error: null })

    vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'appointments') return { update: updateMock, select: selectAppointmentMock }
        if (table === 'invoices') return { update: selectInvoiceMock }
        if (table === 'payments') return { upsert: upsertMock }
        if (table === 'profiles') {
          const profileQuery = {
            data: { notifications_enabled: true },
            error: null,
          }
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue(profileQuery),
                single: vi.fn().mockResolvedValue(profileQuery),
              }),
            }),
          }
        }
        if (table === 'notifications') return { insert: vi.fn().mockResolvedValue({ error: null }) }
        return {}
      }),
    } as any)

    const { POST } = await import('../route')
    const req = new NextRequest('http://localhost:3000/api/webhooks/payments', {
      method: 'POST',
      body: JSON.stringify(mockEvent),
      headers: { 'stripe-signature': 'valid_sig' },
    })

    const res = await POST(req)
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.success).toBe(true)
  })

  it('Procesa checkout.session.completed para órdenes de tienda marcándolas como paid', async () => {
    const mockEvent = {
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'pi_order_999',
          metadata: { order_id: 'order-uuid-999' },
          amount_total: 5500,
        },
      },
    }

    constructEventMock.mockReturnValue(mockEvent)

    const updateOrderMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ error: null }),
    })

    vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'orders') return { update: updateOrderMock }
        return {}
      }),
    } as any)

    const { POST } = await import('../route')
    const req = new NextRequest('http://localhost:3000/api/webhooks/payments', {
      method: 'POST',
      body: JSON.stringify(mockEvent),
      headers: { 'stripe-signature': 'valid_sig' },
    })

    const res = await POST(req)
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.success).toBe(true)
  })

  it('Procesa charge.refunded actualizando el pago y la factura a refunded', async () => {
    const mockEvent = {
      type: 'charge.refunded',
      data: {
        object: {
          id: 'pi_test_123',
        },
      },
    }

    constructEventMock.mockReturnValue(mockEvent)

    const updatePaymentMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({ data: { invoice_id: 'inv-uuid-123' }, error: null }),
        }),
      }),
    })
    const updateInvoiceMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ error: null }),
    })

    vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'payments') return { update: updatePaymentMock }
        if (table === 'invoices') return { update: updateInvoiceMock }
        return {}
      }),
    } as any)

    const { POST } = await import('../route')
    const req = new NextRequest('http://localhost:3000/api/webhooks/payments', {
      method: 'POST',
      body: JSON.stringify(mockEvent),
      headers: { 'stripe-signature': 'valid_sig' },
    })

    const res = await POST(req)
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.success).toBe(true)
  })

  it('Procesa checkout.session.completed idempotentemente si la cita ya estaba confirmed', async () => {
    const mockEvent = {
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'pi_test_already_confirmed',
          metadata: { appointment_id: 'appt-uuid-confirmed' },
          amount_total: 3000,
        },
      },
    }

    constructEventMock.mockReturnValue(mockEvent)

    const updateMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ error: null }),
    })
    const selectInvoiceMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'inv-uuid-123' }, error: null }),
        }),
      }),
    })
    const upsertMock = vi.fn().mockResolvedValue({ error: null })
    const selectAppointmentMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        maybeSingle: vi.fn().mockResolvedValue({
          data: { id: 'appt-uuid-confirmed', status: 'confirmed', vet_id: 'vet-uuid-123', owner_id: 'owner-uuid-123' },
          error: null,
        }),
      }),
    })

    vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'appointments') return { update: updateMock, select: selectAppointmentMock }
        if (table === 'invoices') return { update: selectInvoiceMock }
        if (table === 'payments') return { upsert: upsertMock }
        return {}
      }),
    } as any)

    const { POST } = await import('../route')
    const req = new NextRequest('http://localhost:3000/api/webhooks/payments', {
      method: 'POST',
      body: JSON.stringify(mockEvent),
      headers: { 'stripe-signature': 'valid_sig' },
    })

    const res = await POST(req)
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.success).toBe(true)
    // No debe llamar a update en appointments si ya estaba confirmada
    expect(updateMock).not.toHaveBeenCalled()
  })
})

