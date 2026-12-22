import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as stripeLib from '@/lib/stripe'
import {
  createStripeCheckoutSession,
  createStripePaymentIntent,
  retrieveStripePaymentIntent,
  updateStripePaymentIntentMetadata,
  createStripeRefund,
  verifyStripeWebhookSignature,
} from '../gateway.service'

describe('Stripe Gateway Service', () => {
  const mockStripe = {
    checkout: { sessions: { create: vi.fn() } },
    paymentIntents: { create: vi.fn(), retrieve: vi.fn(), update: vi.fn() },
    refunds: { create: vi.fn() },
    webhooks: { constructEvent: vi.fn() },
  }

  beforeEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
    vi.spyOn(stripeLib, 'getStripeClient').mockReturnValue(mockStripe as any)
  })

  it('delegates checkout sessions, payment intents, metadata updates, refunds, and webhook verification', async () => {
    mockStripe.checkout.sessions.create.mockResolvedValue({ id: 'cs_1', url: 'https://checkout.stripe.com/1' })
    mockStripe.paymentIntents.create.mockResolvedValue({ id: 'pi_1', client_secret: 'secret_1' })
    mockStripe.paymentIntents.retrieve.mockResolvedValue({ id: 'pi_1', status: 'succeeded' })
    mockStripe.paymentIntents.update.mockResolvedValue({ id: 'pi_1', metadata: { order_id: 'ord_1' } })
    mockStripe.refunds.create.mockResolvedValue({ id: 're_1' })
    mockStripe.webhooks.constructEvent.mockReturnValue({ type: 'payment_intent.succeeded' })

    const session = await createStripeCheckoutSession({ mode: 'payment' }, { timeout: 8000 })
    expect(session.id).toBe('cs_1')
    expect(mockStripe.checkout.sessions.create).toHaveBeenCalledWith({ mode: 'payment' }, { timeout: 8000 })

    // Without options: passes 1 argument
    await createStripePaymentIntent({ amount: 1000, currency: 'eur' })
    expect(mockStripe.paymentIntents.create).toHaveBeenCalledWith({ amount: 1000, currency: 'eur' })

    // With options: passes 2 arguments
    await createStripePaymentIntent({ amount: 2000, currency: 'eur' }, { timeout: 8000 })
    expect(mockStripe.paymentIntents.create).toHaveBeenCalledWith({ amount: 2000, currency: 'eur' }, { timeout: 8000 })

    const pi = await retrieveStripePaymentIntent('pi_1')
    expect(pi.status).toBe('succeeded')

    await updateStripePaymentIntentMetadata('pi_1', { order_id: 'ord_1' })
    expect(mockStripe.paymentIntents.update).toHaveBeenCalledWith('pi_1', { metadata: { order_id: 'ord_1' } })

    await createStripeRefund({ payment_intent: 'pi_1', reason: 'requested_by_customer' })
    expect(mockStripe.refunds.create).toHaveBeenCalledWith({ payment_intent: 'pi_1', reason: 'requested_by_customer' })

    const evt = verifyStripeWebhookSignature('raw', 'sig', 'whsec_test')
    expect(evt.type).toBe('payment_intent.succeeded')
  })
})
