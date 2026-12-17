/**
 * Checkout Domain Service (Owner Module)
 *
 * Patrón Controller-Service:
 *  - La evaluación de carrito y cálculo de envío reside en `store-cart.service.ts`.
 *  - Toda comunicación con la pasarela de pago se delega a `@/services/stripe`.
 *  - La ruta BFF `src/app/api/checkout/route.ts` actúa como thin controller.
 */
import { createAdminClient } from '@/lib/supabase/admin'
import { toDeterministicUuid } from '@/lib/stripe'
import {
  createStripePaymentIntent,
  createStripeRefund,
  retrieveStripePaymentIntent,
  updateStripePaymentIntentMetadata,
} from '@/services/stripe'
import {
  FREE_SHIPPING_THRESHOLD,
  DEFAULT_SHIPPING_FEE,
  checkoutItemSchema,
  checkoutInputSchema,
  storeConfirmPaymentSchema,
  evaluateStoreCart,
  type CheckoutInput,
  type StoreConfirmPaymentInput,
  type CheckoutResultSuccess,
  type CheckoutResultError,
  type CheckoutResult,
  type StorePaymentIntentResultSuccess,
  type StorePaymentIntentResult,
} from './store-cart.service'

export {
  toDeterministicUuid,
  FREE_SHIPPING_THRESHOLD,
  DEFAULT_SHIPPING_FEE,
  checkoutItemSchema,
  checkoutInputSchema,
  storeConfirmPaymentSchema,
  type CheckoutInput,
  type StoreConfirmPaymentInput,
  type CheckoutResultSuccess,
  type CheckoutResultError,
  type CheckoutResult,
  type StorePaymentIntentResultSuccess,
  type StorePaymentIntentResult,
}

/**
 * Fase 1: Prepara la sesión de pago en Stripe creando un PaymentIntent
 * recalculado server-side con metadata para trazabilidad.
 */
export async function createStorePaymentIntent(
  profileId: string,
  rawInput: unknown
): Promise<StorePaymentIntentResult> {
  const parsed = checkoutInputSchema.safeParse(rawInput)
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]
    return {
      success: false,
      code: 'INVALID_INPUT',
      error: firstIssue?.message || 'Datos de compra inválidos',
      details: parsed.error.issues,
    }
  }

  const { items, deliveryMode, shippingAddress } = parsed.data
  const evaluation = await evaluateStoreCart(profileId, items, deliveryMode, shippingAddress)
  if (!evaluation.success) {
    return evaluation
  }

  try {
    const amountInCents = Math.round(evaluation.totalAmount * 100)
    const paymentIntent = await createStripePaymentIntent({
      amount: amountInCents,
      currency: 'eur',
      automatic_payment_methods: { enabled: true },
      metadata: {
        owner_id: profileId,
        delivery_mode: deliveryMode,
        shipping_address: evaluation.finalAddress || '',
        total_items: String(evaluation.totalItemsCount),
      },
    })

    if (!paymentIntent.client_secret) {
      return {
        success: false,
        code: 'TRANSACTION_FAILED',
        error: 'No se pudo inicializar el secreto de pago en la pasarela.',
      }
    }

    return {
      success: true,
      data: {
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id,
        total: evaluation.totalAmount,
        subtotal: evaluation.subtotal,
        shippingFee: evaluation.shippingFee,
      },
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('[checkout.service] Error al crear Stripe PaymentIntent:', message)
    return {
      success: false,
      code: 'TRANSACTION_FAILED',
      error: 'Error al conectar con la pasarela de pagos.',
    }
  }
}

// Lock en memoria para prevenir 409 Conflict en Stripe por peticiones concurrentes con misma Idempotency-Key
const confirmLocks = new Map<string, Promise<CheckoutResult>>()

/**
 * Fase 2: Confirma el pago verificado en Stripe y ejecuta atómicamente la orden
 * en PostgreSQL. Si el stock se agotó en el segundo del cobro, emite reembolso automático.
 */
export async function confirmStorePayment(
  profileId: string,
  rawInput: unknown
): Promise<CheckoutResult> {
  const parsed = storeConfirmPaymentSchema.safeParse(rawInput)
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]
    return {
      success: false,
      code: 'INVALID_INPUT',
      error: firstIssue?.message || 'Datos de confirmación inválidos',
      details: parsed.error.issues,
    }
  }

  const { paymentIntentId, items, deliveryMode, shippingAddress } = parsed.data

  if (confirmLocks.has(paymentIntentId)) {
    console.log(`[checkout.service] Retorno idempotente desde lock en memoria para PaymentIntent ${paymentIntentId}`)
    return confirmLocks.get(paymentIntentId)!
  }

  const processPromise = (async (): Promise<CheckoutResult> => {
    let paymentIntent
    try {
      paymentIntent = await retrieveStripePaymentIntent(paymentIntentId)
      if (paymentIntent.status !== 'succeeded') {
        return {
          success: false,
          code: 'PAYMENT_UNCONFIRMED',
          error: `El estado del pago es '${paymentIntent.status}'. No se ha completado la transacción.`,
        }
      }
    } catch (stripeErr: unknown) {
      const msg = stripeErr instanceof Error ? stripeErr.message : String(stripeErr)
      console.error('[checkout.service] Error al verificar PaymentIntent en Stripe:', msg)
      return {
        success: false,
        code: 'TRANSACTION_FAILED',
        error: 'Error al validar el pago con la entidad bancaria.',
      }
    }

    const evaluation = await evaluateStoreCart(profileId, items, deliveryMode, shippingAddress)
    if (!evaluation.success) {
      return evaluation
    }

    if (paymentIntent?.metadata?.order_id) {
      console.log(`[checkout.service] Retorno idempotente para PaymentIntent ${paymentIntentId} - Orden ${paymentIntent.metadata.order_id}`)
      return {
        success: true,
        data: {
          orderId: paymentIntent.metadata.order_id,
          total: evaluation.totalAmount,
          subtotal: evaluation.subtotal,
          shippingFee: evaluation.shippingFee,
        },
      }
    }

    const admin = createAdminClient()
    const { data: orderId, error: rpcError } = await admin.rpc('create_store_order_transaction', {
      p_owner_id: profileId,
      p_payment_method: 'credit_card',
      p_shipping_address: evaluation.hasPhysicalProducts && deliveryMode === 'delivery' ? evaluation.finalAddress : null,
      p_total_amount: evaluation.totalAmount,
      p_items: evaluation.orderItemsData,
    })

    if (rpcError || !orderId) {
      const errMsg = rpcError?.message || ''
      console.error('[checkout.service] Error en create_store_order_transaction tras cobro exitoso:', errMsg)

      if (errMsg.toLowerCase().includes('stock insuficiente')) {
        try {
          await createStripeRefund(
            {
              payment_intent: paymentIntentId,
              reason: 'requested_by_customer',
            },
            {
              idempotencyKey: toDeterministicUuid(`refund_${paymentIntentId}`),
            }
          )
          console.warn(`[checkout.service] Reembolso automático emitido exitosamente para PaymentIntent ${paymentIntentId}`)
        } catch (refundErr: unknown) {
          console.error('[checkout.service] Error crítico al emitir reembolso automático:', refundErr)
        }

        return {
          success: false as const,
          code: 'INSUFFICIENT_STOCK',
          error: `${errMsg}. El importe ha sido reembolsado automáticamente a tu tarjeta.`,
        }
      }

      return {
        success: false as const,
        code: 'TRANSACTION_FAILED',
        error: 'Error al registrar el pedido en el sistema.',
      }
    }

    try {
      await updateStripePaymentIntentMetadata(paymentIntentId, { order_id: orderId })
    } catch (metaErr) {
      console.warn('[checkout.service] No se pudo adjuntar order_id a PaymentIntent en Stripe:', metaErr)
    }

    return {
      success: true,
      data: {
        orderId,
        total: evaluation.totalAmount,
        subtotal: evaluation.subtotal,
        shippingFee: evaluation.shippingFee,
      },
    }
  })()

  confirmLocks.set(paymentIntentId, processPromise)

  try {
    return await processPromise
  } finally {
    setTimeout(() => {
      confirmLocks.delete(paymentIntentId)
    }, 30000)
  }
}

/**
 * Procesa la compra directa de la tienda (Modo síncrono para tests y bypass legacy).
 */
export async function processStoreCheckout(
  profileId: string,
  rawInput: unknown
): Promise<CheckoutResult> {
  const parsed = checkoutInputSchema.safeParse(rawInput)
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]
    return {
      success: false,
      code: 'INVALID_INPUT',
      error: firstIssue?.message || 'Datos de compra inválidos',
      details: parsed.error.issues,
    }
  }

  const { items, deliveryMode, shippingAddress, paymentMethod } = parsed.data
  const evaluation = await evaluateStoreCart(profileId, items, deliveryMode, shippingAddress)
  if (!evaluation.success) {
    return evaluation
  }

  const admin = createAdminClient()
  const safePaymentMethod = ['credit_card', 'bizum', 'stripe'].includes(paymentMethod) ? paymentMethod : 'credit_card'

  const { data: orderId, error: rpcError } = await admin.rpc('create_store_order_transaction', {
    p_owner_id: profileId,
    p_payment_method: safePaymentMethod,
    p_shipping_address: evaluation.hasPhysicalProducts && deliveryMode === 'delivery' ? evaluation.finalAddress : null,
    p_total_amount: evaluation.totalAmount,
    p_items: evaluation.orderItemsData,
  })

  if (rpcError || !orderId) {
    const errMsg = rpcError?.message || ''
    console.error('[checkout.service] Error executing create_store_order_transaction:', errMsg)

    if (errMsg.toLowerCase().includes('stock insuficiente')) {
      return {
        success: false,
        code: 'INSUFFICIENT_STOCK',
        error: errMsg,
      }
    }

    return {
      success: false,
      code: 'TRANSACTION_FAILED',
      error: 'Error al registrar el pedido en el sistema.',
    }
  }

  return {
    success: true,
    data: {
      orderId,
      total: evaluation.totalAmount,
      subtotal: evaluation.subtotal,
      shippingFee: evaluation.shippingFee,
    },
  }
}
