import Stripe from 'stripe'
import { createHash } from 'crypto'

let stripeInstance: Stripe | null = null

/**
 * Retorna el cliente oficial de Stripe como singleton.
 * Lanza un error controlado si STRIPE_SECRET_KEY no está configurada.
 */
export function getStripeClient(): Stripe {
  const secretKey = process.env.STRIPE_SECRET_KEY
  if (!secretKey) {
    throw new Error('STRIPE_SECRET_KEY no configurada en las variables de entorno.')
  }

  if (!stripeInstance) {
    stripeInstance = new Stripe(secretKey, {
      typescript: true,
    })
  }

  return stripeInstance
}

/**
 * Convierte cualquier identificador externo de Stripe (PaymentIntent, CheckoutSession, etc.)
 * en un UUID v4 determinista para cumplir con el tipo de columna UUID en Postgres (payments.idempotency_key).
 */
export function toDeterministicUuid(input: string): string {
  const hash = createHash('md5').update(input).digest('hex')
  const variant = ((parseInt(hash.substring(16, 17), 16) & 0x3) | 0x8).toString(16)
  return `${hash.substring(0, 8)}-${hash.substring(8, 12)}-4${hash.substring(13, 16)}-${variant}${hash.substring(17, 20)}-${hash.substring(20, 32)}`
}
