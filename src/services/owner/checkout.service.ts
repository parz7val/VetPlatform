/**
 * Checkout Domain Service (Owner Module)
 *
 * Patrón Controller-Service:
 *  - Toda la lógica transaccional de checkout, cálculo de envíos,
 *    validación de inventario y anti-manipulación de precios reside aquí.
 *  - La ruta BFF src/app/api/checkout/route.ts actúa como thin controller.
 *
 * Principios de Seguridad:
 *  - Anti-BOLA: Valida que el pedido se asocie estrictamente al perfil del usuario autenticado.
 *  - Anti-Tampering: El precio se recalcula siempre desde la base de datos, ignorando montos del cliente.
 *  - Concurrencia segura: Gestión de stock atómico con respuesta tipada ante agotamiento.
 *  - Resiliencia Stripe: Ciclo en 2 fases (Intent -> Confirmación) con rollback de reembolso automático ante conflictos de stock.
 */
import { createAdminClient } from '@/lib/supabase/admin'
import { getStripeClient } from '@/lib/stripe'
import { z } from 'zod'
import { createHash } from 'crypto'

export function toDeterministicUuid(input: string): string {
  const hash = createHash('md5').update(input).digest('hex')
  const variant = ((parseInt(hash.substring(16, 17), 16) & 0x3) | 0x8).toString(16)
  return `${hash.substring(0, 8)}-${hash.substring(8, 12)}-4${hash.substring(13, 16)}-${variant}${hash.substring(17, 20)}-${hash.substring(20, 32)}`
}

export const FREE_SHIPPING_THRESHOLD = 25
export const DEFAULT_SHIPPING_FEE = 2.99

export const checkoutItemSchema = z.object({
  productId: z.string().uuid('ID de producto inválido'),
  quantity: z.number().int().positive('La cantidad debe ser un entero positivo'),
})

export const checkoutInputSchema = z.object({
  items: z.array(checkoutItemSchema).min(1, 'El carrito está vacío'),
  deliveryMode: z.enum(['delivery', 'pickup']).default('delivery'),
  shippingAddress: z.string().trim().nullable().optional(),
  paymentMethod: z.enum(['credit_card', 'bizum', 'stripe']).default('credit_card'),
})

export type CheckoutInput = z.infer<typeof checkoutInputSchema>

export const storeConfirmPaymentSchema = z.object({
  paymentIntentId: z.string().min(1, 'Identificador de pago requerido'),
  items: z.array(checkoutItemSchema).min(1, 'El carrito está vacío'),
  deliveryMode: z.enum(['delivery', 'pickup']).default('delivery'),
  shippingAddress: z.string().trim().nullable().optional(),
})

export type StoreConfirmPaymentInput = z.infer<typeof storeConfirmPaymentSchema>

export interface CheckoutResultSuccess {
  success: true
  data: {
    orderId: string
    total: number
    subtotal: number
    shippingFee: number
  }
}

export interface CheckoutResultError {
  success: false
  code: 'INVALID_INPUT' | 'PROFILE_NOT_FOUND' | 'PRODUCTS_NOT_FOUND' | 'INACTIVE_PRODUCTS' | 'ADDRESS_REQUIRED' | 'INSUFFICIENT_STOCK' | 'TRANSACTION_FAILED' | 'PAYMENT_UNCONFIRMED'
  error: string
  details?: unknown
}

export type CheckoutResult = CheckoutResultSuccess | CheckoutResultError

export interface StorePaymentIntentResultSuccess {
  success: true
  data: {
    clientSecret: string
    paymentIntentId: string
    total: number
    subtotal: number
    shippingFee: number
  }
}

export type StorePaymentIntentResult = StorePaymentIntentResultSuccess | CheckoutResultError

interface EvaluatedCartSuccess {
  success: true
  subtotal: number
  shippingFee: number
  totalAmount: number
  hasPhysicalProducts: boolean
  finalAddress: string | null
  orderItemsData: {
    product_id: string
    quantity: number
    unit_price: number
    item_type: string
  }[]
  totalItemsCount: number
}

type EvaluatedCartResult = EvaluatedCartSuccess | CheckoutResultError

/**
 * Evalúa y calcula de forma segura el subtotal, costes de envío e inventario
 * directamente desde la base de datos (Anti-Tampering).
 */
async function evaluateStoreCart(
  profileId: string,
  items: z.infer<typeof checkoutItemSchema>[],
  deliveryMode: 'delivery' | 'pickup',
  shippingAddress?: string | null
): Promise<EvaluatedCartResult> {
  if (!profileId?.trim()) {
    return {
      success: false,
      code: 'PROFILE_NOT_FOUND',
      error: 'Perfil de usuario no identificado',
    }
  }

  // 1. Consolidar y deduplicar ítems del carrito
  const consolidatedMap = new Map<string, number>()
  for (const item of items) {
    const current = consolidatedMap.get(item.productId) || 0
    consolidatedMap.set(item.productId, current + item.quantity)
  }

  const consolidatedItems = Array.from(consolidatedMap.entries()).map(([productId, quantity]) => ({
    productId,
    quantity,
  }))
  const productIds = consolidatedItems.map(i => i.productId)

  const admin = createAdminClient()

  // 2. Obtener productos reales de la base de datos
  const { data: products, error: productsError } = await admin
    .from('products')
    .select('id, name, price, item_type, is_active, stock_quantity')
    .in('id', productIds)

  const foundMap = new Map((products || []).map(p => [p.id, p]))
  const allFound = productIds.every(id => foundMap.has(id))

  if (productsError || !products || !allFound) {
    return {
      success: false,
      code: 'PRODUCTS_NOT_FOUND',
      error: 'Uno o más productos ya no se encuentran en el catálogo.',
    }
  }

  // 3. Verificar disponibilidad y activación
  const inactive = products.find(p => !p.is_active)
  if (inactive) {
    return {
      success: false,
      code: 'INACTIVE_PRODUCTS',
      error: `El producto "${inactive.name}" ya no está disponible.`,
    }
  }

  // 4. Validar modalidad de entrega y dirección
  const hasPhysicalProducts = products.some(p => p.item_type === 'product' || !p.item_type)
  const isDelivery = deliveryMode === 'delivery'
  const finalAddress = shippingAddress?.trim() || null

  if (hasPhysicalProducts && isDelivery && !finalAddress) {
    return {
      success: false,
      code: 'ADDRESS_REQUIRED',
      error: 'La dirección de entrega es obligatoria para pedidos con productos físicos a domicilio.',
    }
  }

  // 5. Cálculo contable exacto en servidor
  let subtotal = 0
  const orderItemsData = consolidatedItems.map(item => {
    const product = products.find(p => p.id === item.productId)!
    subtotal += product.price * item.quantity

    return {
      product_id: product.id,
      quantity: item.quantity,
      unit_price: product.price,
      item_type: product.item_type || 'product',
    }
  })

  const shippingFee = (deliveryMode === 'pickup' || !hasPhysicalProducts)
    ? 0
    : (subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : DEFAULT_SHIPPING_FEE)

  const totalAmount = Number((subtotal + shippingFee).toFixed(2))
  const totalItemsCount = consolidatedItems.reduce((acc, i) => acc + i.quantity, 0)

  return {
    success: true,
    subtotal,
    shippingFee,
    totalAmount,
    hasPhysicalProducts,
    finalAddress,
    orderItemsData,
    totalItemsCount,
  }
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
    const stripe = getStripeClient()
    const amountInCents = Math.round(evaluation.totalAmount * 100)

    const paymentIntent = await stripe.paymentIntents.create({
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

  // Guardia contra 409 Replay concurrente: Si ya hay una promesa en curso para este PaymentIntent, la reutilizamos.
  if (confirmLocks.has(paymentIntentId)) {
    console.log(`[checkout.service] Retorno idempotente desde lock en memoria para PaymentIntent ${paymentIntentId}`)
    return confirmLocks.get(paymentIntentId)!
  }

  const processPromise = (async (): Promise<CheckoutResult> => {
    // 1. Verificar el pago con Stripe SDK
    let stripe
    let paymentIntent
    try {
      stripe = getStripeClient()
      paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId)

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

    // 2. Evaluar el carrito y precios
    const evaluation = await evaluateStoreCart(profileId, items, deliveryMode, shippingAddress)
    if (!evaluation.success) {
      return evaluation
    }

    // Guardia de Idempotencia (Anti 409 Replay en reintentos de red secuenciales)
    // Si un reintento del cliente llega aquí y la orden ya fue creada en un intento exitoso anterior,
    // retornamos éxito en lugar de intentar decrementar stock de nuevo (lo cual fallaría).
    if (paymentIntent && paymentIntent.metadata && paymentIntent.metadata.order_id) {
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

    // 3. Ejecutar la RPC atómica en PostgreSQL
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

      // Rollback automático: Reembolsar a la tarjeta si el stock se agotó durante el pago
      if (errMsg.toLowerCase().includes('stock insuficiente')) {
        try {
          await stripe.refunds.create({
            payment_intent: paymentIntentId,
            reason: 'requested_by_customer'
          }, {
            idempotencyKey: toDeterministicUuid(`refund_${paymentIntentId}`)
          })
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

    // Sincronizar orderId en los metadatos de Stripe para reconciliación en webhooks
    try {
      if (stripe && typeof stripe.paymentIntents?.update === 'function') {
        await stripe.paymentIntents.update(paymentIntentId, {
          metadata: { order_id: orderId },
        })
      }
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
    // Liberar el lock después de 30 segundos (suficiente para mitigar carreras de red)
    setTimeout(() => {
      confirmLocks.delete(paymentIntentId)
    }, 30000)
  }
}

/**
 * Procesa la compra directa de la tienda (Modo síncrono para tests y bypass legacy).
 * Mantiene 100% de retrocompatibilidad con las pruebas unitarias existentes.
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
