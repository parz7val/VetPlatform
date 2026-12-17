import { describe, it, expect, vi, beforeEach } from 'vitest'
import { processStripeWebhookEvent } from '../webhook-handlers.service'
import * as gatewayModule from '../gateway.service'
import * as insertNotifModule from '@/lib/notifications/insert'

describe('Stripe Webhook Handlers Service', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  it('confirms pending appointment, marks invoice paid, upserts payment, and notifies vet once', async () => {
    const notifSpy = vi.spyOn(insertNotifModule, 'insertNotification').mockResolvedValue(true)
    const apptUpdateEq = vi.fn().mockResolvedValue({ error: null })
    const upsertSpy = vi.fn().mockResolvedValue({ error: null })

    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === 'appointments') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: 'appt-1', status: 'pending', vet_id: 'vet-1', owner_id: 'owner-1' },
                  error: null,
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({ eq: apptUpdateEq }),
          }
        }
        if (table === 'invoices') {
          return {
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                select: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'inv-1' }, error: null }),
                }),
              }),
            }),
          }
        }
        if (table === 'payments') {
          return { upsert: upsertSpy }
        }
        return {}
      }),
    } as any

    const res = await processStripeWebhookEvent(mockAdmin, {
      type: 'payment_intent.succeeded',
      data: {
        object: {
          id: 'pi_123',
          amount: 4500,
          metadata: { appointment_id: 'appt-1' },
        },
      },
    })

    expect(res.status).toBe(200)
    expect(apptUpdateEq).toHaveBeenCalledWith('id', 'appt-1')
    expect(upsertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        invoice_id: 'inv-1',
        amount: 45,
        gateway_reference_id: 'pi_123',
        status: 'completed',
      }),
      { onConflict: 'idempotency_key' }
    )
    expect(notifSpy).toHaveBeenCalledTimes(1)
  })

  it('auto-refunds when payment targets an inactive or missing user plan', async () => {
    const refundSpy = vi.spyOn(gatewayModule, 'createStripeRefund').mockResolvedValue({ id: 're_plan_1' } as any)

    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === 'user_plans') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: { is_active: false }, error: null }),
              }),
            }),
          }
        }
        return {}
      }),
    } as any

    const res = await processStripeWebhookEvent(mockAdmin, {
      type: 'payment_intent.succeeded',
      data: {
        object: {
          id: 'pi_plan_999',
          metadata: { type: 'user_plan', profile_id: 'prof-1', plan_id: 'plan-old' },
        },
      },
    })

    expect(res.status).toBe(200)
    expect(refundSpy).toHaveBeenCalledWith({
      payment_intent: 'pi_plan_999',
      reason: 'requested_by_customer',
    })
  })

  it('handles charge.refunded and updates payment, invoice, and appointment status', async () => {
    const payUpdateEq = vi.fn().mockResolvedValue({ error: null })
    const invUpdateEq = vi.fn().mockResolvedValue({ error: null })
    const apptUpdateIn = vi.fn().mockResolvedValue({ error: null })

    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === 'payments') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: 'pay-1', invoice_id: 'inv-1', amount: 30, payment_method: 'credit_card' },
                  error: null,
                }),
              }),
            }),
            upsert: vi.fn().mockResolvedValue({ error: null }),
            update: vi.fn().mockReturnValue({ eq: payUpdateEq }),
          }
        }
        if (table === 'invoices') {
          return {
            update: vi.fn().mockReturnValue({ eq: invUpdateEq }),
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { appointment_id: 'appt-1', order_id: null },
                  error: null,
                }),
              }),
            }),
          }
        }
        if (table === 'appointments') {
          return {
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({ in: apptUpdateIn }),
            }),
          }
        }
        return {}
      }),
    } as any

    const res = await processStripeWebhookEvent(mockAdmin, {
      type: 'charge.refunded',
      data: {
        object: {
          payment_intent: 'pi_ref_1',
          amount: 3000,
          amount_refunded: 3000,
          refunds: { data: [{ id: 're_1', amount: 3000 }] },
        },
      },
    })

    expect(res.status).toBe(200)
    expect(payUpdateEq).toHaveBeenCalledWith('id', 'pay-1')
    expect(invUpdateEq).toHaveBeenCalledWith('id', 'inv-1')
    expect(apptUpdateIn).toHaveBeenCalledWith('status', ['pending', 'confirmed'])
  })
})
