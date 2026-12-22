import type Stripe from 'stripe'
import { getStripeClient } from '@/lib/stripe'

/**
 * Gateway centralizado sobre el SDK oficial de Stripe (`@/lib/stripe`).
 * Toda llamada directa a Checkout Sessions, PaymentIntents, Refunds y Webhooks
 * pasa por aquí para desacoplar la pasarela de la lógica de dominio y preparar
 * la extensión a Stripe Connect Express.
 */

export async function createStripeCheckoutSession(
  params: Stripe.Checkout.SessionCreateParams,
  options?: Stripe.RequestOptions
): Promise<Stripe.Checkout.Session> {
  const stripe = getStripeClient()
  return options
    ? stripe.checkout.sessions.create(params, options)
    : stripe.checkout.sessions.create(params)
}

export async function createStripePaymentIntent(
  params: Stripe.PaymentIntentCreateParams,
  options?: Stripe.RequestOptions
): Promise<Stripe.PaymentIntent> {
  const stripe = getStripeClient()
  return options
    ? stripe.paymentIntents.create(params, options)
    : stripe.paymentIntents.create(params)
}

export async function retrieveStripePaymentIntent(
  paymentIntentId: string,
  options?: Stripe.RequestOptions
): Promise<Stripe.PaymentIntent> {
  const stripe = getStripeClient()
  return options
    ? stripe.paymentIntents.retrieve(paymentIntentId, undefined, options)
    : stripe.paymentIntents.retrieve(paymentIntentId)
}

export async function updateStripePaymentIntentMetadata(
  paymentIntentId: string,
  metadata: Stripe.MetadataParam
): Promise<Stripe.PaymentIntent | null> {
  const stripe = getStripeClient()
  if (typeof stripe.paymentIntents?.update !== 'function') {
    return null
  }
  return stripe.paymentIntents.update(paymentIntentId, { metadata })
}

export async function createStripeRefund(
  params: Stripe.RefundCreateParams,
  options?: Stripe.RequestOptions
): Promise<Stripe.Refund> {
  const stripe = getStripeClient()
  return options
    ? stripe.refunds.create(params, options)
    : stripe.refunds.create(params)
}

export function verifyStripeWebhookSignature(
  rawBody: string,
  signature: string,
  webhookSecret: string
): Stripe.Event {
  const stripe = getStripeClient()
  return stripe.webhooks.constructEvent(rawBody, signature, webhookSecret)
}
