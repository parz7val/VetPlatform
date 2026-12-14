import { describe, it, expect, vi, beforeEach } from 'vitest'
import { processStoreCheckout, DEFAULT_SHIPPING_FEE } from '../checkout.service'

// ─── Mocks ───────────────────────────────────────────────────────────────────
let mockProductsResponse: () => { data: unknown; error: unknown } = () => ({
  data: [
    {
      id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      name: 'Pienso Premium',
      price: 20.0,
      item_type: 'product',
      is_active: true,
      stock_quantity: 10,
    },
    {
      id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
      name: 'Baño e Higiene Canina',
      price: 15.0,
      item_type: 'service',
      is_active: true,
      stock_quantity: 0,
    }
  ],
  error: null,
})

let mockRpcResponse: () => { data: unknown; error: { message: string } | null } = () => ({
  data: 'order-uuid-1234',
  error: null,
})

const mockAdminSupabase = {
  from: vi.fn((table: string) => {
    if (table === 'products') {
      return {
        select: () => ({
          in: async (_col: string, ids: string[]) => {
            const raw = mockProductsResponse()
            const filtered = Array.isArray(raw.data)
              ? raw.data.filter((p: any) => ids.includes(p.id))
              : raw.data
            return { data: filtered, error: raw.error }
          },
        }),
      }
    }
    return {}
  }),
  rpc: vi.fn(async () => mockRpcResponse()),
}

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(() => mockAdminSupabase),
}))

describe('Checkout Domain Service — Unit Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockProductsResponse = () => ({
      data: [
        {
          id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
          name: 'Pienso Premium',
          price: 20.0,
          item_type: 'product',
          is_active: true,
          stock_quantity: 10,
        },
        {
          id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
          name: 'Baño e Higiene Canina',
          price: 15.0,
          item_type: 'service',
          is_active: true,
          stock_quantity: 0,
        }
      ],
      error: null,
    })
    mockRpcResponse = () => ({
      data: 'order-uuid-1234',
      error: null,
    })
  })

  it('calcula envío de 2.99€ cuando el subtotal con productos físicos es menor a 25€', async () => {
    const input = {
      items: [{ productId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', quantity: 1 }],
      deliveryMode: 'delivery' as const,
      shippingAddress: 'Calle Mayor 24, Madrid',
      paymentMethod: 'credit_card' as const,
    }

    const result = await processStoreCheckout('profile-123', input)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.subtotal).toBe(20.0)
      expect(result.data.shippingFee).toBe(DEFAULT_SHIPPING_FEE)
      expect(result.data.total).toBe(22.99)
    }
  })

  it('aplica envío gratuito (0€) cuando el subtotal es mayor o igual a 25€', async () => {
    const input = {
      items: [{ productId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', quantity: 2 }], // 40€
      deliveryMode: 'delivery' as const,
      shippingAddress: 'Calle Mayor 24, Madrid',
      paymentMethod: 'credit_card' as const,
    }

    const result = await processStoreCheckout('profile-123', input)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.subtotal).toBe(40.0)
      expect(result.data.shippingFee).toBe(0)
      expect(result.data.total).toBe(40.0)
    }
  })

  it('permite modalidad pickup (recogida en clínica) sin dirección postal y sin gastos de envío', async () => {
    const input = {
      items: [{ productId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', quantity: 1 }],
      deliveryMode: 'pickup' as const,
      shippingAddress: null,
      paymentMethod: 'credit_card' as const,
    }

    const result = await processStoreCheckout('profile-123', input)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.shippingFee).toBe(0)
      expect(result.data.total).toBe(20.0)
    }
  })

  it('rechaza con ADDRESS_REQUIRED si hay productos físicos a domicilio sin dirección', async () => {
    const input = {
      items: [{ productId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', quantity: 1 }],
      deliveryMode: 'delivery' as const,
      shippingAddress: '',
      paymentMethod: 'credit_card' as const,
    }

    const result = await processStoreCheckout('profile-123', input)
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.code).toBe('ADDRESS_REQUIRED')
    }
  })

  it('permite compras de solo servicios sin dirección y sin gastos de envío', async () => {
    const input = {
      items: [{ productId: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22', quantity: 1 }],
      deliveryMode: 'delivery' as const,
      shippingAddress: null,
      paymentMethod: 'credit_card' as const,
    }

    const result = await processStoreCheckout('profile-123', input)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.shippingFee).toBe(0)
      expect(result.data.total).toBe(15.0)
    }
  })

  it('consolida cantidades duplicadas del mismo producto antes de enviar a base de datos', async () => {
    const input = {
      items: [
        { productId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', quantity: 1 },
        { productId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', quantity: 2 },
      ],
      deliveryMode: 'pickup' as const,
      shippingAddress: null,
      paymentMethod: 'credit_card' as const,
    }

    const result = await processStoreCheckout('profile-123', input)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.subtotal).toBe(60.0) // 3 * 20€
    }
  })

  it('rechaza con INACTIVE_PRODUCTS si alguno de los ítems está inactivo', async () => {
    mockProductsResponse = () => ({
      data: [
        {
          id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
          name: 'Pienso Descontinuado',
          price: 20.0,
          item_type: 'product',
          is_active: false,
          stock_quantity: 0,
        }
      ],
      error: null,
    })

    const input = {
      items: [{ productId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', quantity: 1 }],
      deliveryMode: 'pickup' as const,
      shippingAddress: null,
      paymentMethod: 'credit_card' as const,
    }

    const result = await processStoreCheckout('profile-123', input)
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.code).toBe('INACTIVE_PRODUCTS')
    }
  })

  it('captura excepción de stock insuficiente de la RPC y devuelve INSUFFICIENT_STOCK con mensaje descriptivo', async () => {
    mockRpcResponse = () => ({
      data: null,
      error: { message: 'Stock insuficiente para "Pienso Premium": solicitado 5, disponible 2' },
    })

    const input = {
      items: [{ productId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', quantity: 5 }],
      deliveryMode: 'pickup' as const,
      shippingAddress: null,
      paymentMethod: 'credit_card' as const,
    }

    const result = await processStoreCheckout('profile-123', input)
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.code).toBe('INSUFFICIENT_STOCK')
      expect(result.error).toMatch(/Stock insuficiente/i)
    }
  })
})
