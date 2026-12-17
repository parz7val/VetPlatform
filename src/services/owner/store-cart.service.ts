import { createAdminClient } from '@/lib/supabase/admin'
import { z } from 'zod'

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
  code:
    | 'INVALID_INPUT'
    | 'PROFILE_NOT_FOUND'
    | 'PRODUCTS_NOT_FOUND'
    | 'INACTIVE_PRODUCTS'
    | 'ADDRESS_REQUIRED'
    | 'INSUFFICIENT_STOCK'
    | 'TRANSACTION_FAILED'
    | 'PAYMENT_UNCONFIRMED'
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

export interface EvaluatedCartSuccess {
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

export type EvaluatedCartResult = EvaluatedCartSuccess | CheckoutResultError

/**
 * Evalúa y calcula de forma segura el subtotal, costes de envío e inventario
 * directamente desde la base de datos (Anti-Tampering).
 */
export async function evaluateStoreCart(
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

  const consolidatedMap = new Map<string, number>()
  for (const item of items) {
    const current = consolidatedMap.get(item.productId) || 0
    consolidatedMap.set(item.productId, current + item.quantity)
  }

  const consolidatedItems = Array.from(consolidatedMap.entries()).map(([productId, quantity]) => ({
    productId,
    quantity,
  }))
  const productIds = consolidatedItems.map((i) => i.productId)

  const admin = createAdminClient()

  const { data: products, error: productsError } = await admin
    .from('products')
    .select('id, name, price, item_type, is_active, stock_quantity')
    .in('id', productIds)

  const foundMap = new Map((products || []).map((p) => [p.id, p]))
  const allFound = productIds.every((id) => foundMap.has(id))

  if (productsError || !products || !allFound) {
    return {
      success: false,
      code: 'PRODUCTS_NOT_FOUND',
      error: 'Uno o más productos ya no se encuentran en el catálogo.',
    }
  }

  const inactive = products.find((p) => !p.is_active)
  if (inactive) {
    return {
      success: false,
      code: 'INACTIVE_PRODUCTS',
      error: `El producto "${inactive.name}" ya no está disponible.`,
    }
  }

  const hasPhysicalProducts = products.some((p) => p.item_type === 'product' || !p.item_type)
  const isDelivery = deliveryMode === 'delivery'
  const finalAddress = shippingAddress?.trim() || null

  if (hasPhysicalProducts && isDelivery && !finalAddress) {
    return {
      success: false,
      code: 'ADDRESS_REQUIRED',
      error: 'La dirección de entrega es obligatoria para pedidos con productos físicos a domicilio.',
    }
  }

  let subtotal = 0
  const orderItemsData = consolidatedItems.map((item) => {
    const product = products.find((p) => p.id === item.productId)!
    subtotal += product.price * item.quantity

    return {
      product_id: product.id,
      quantity: item.quantity,
      unit_price: product.price,
      item_type: product.item_type || 'product',
    }
  })

  const shippingFee =
    deliveryMode === 'pickup' || !hasPhysicalProducts
      ? 0
      : subtotal >= FREE_SHIPPING_THRESHOLD
        ? 0
        : DEFAULT_SHIPPING_FEE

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
