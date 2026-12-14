import { describe, it, expect, vi, beforeEach } from 'vitest'

// ─── Mock state ───────────────────────────────────────────────────────────────
let mockUser: { id: string } | null = { id: 'user-owner-1' }
let mockProfileResponse: () => { data: unknown; error: unknown } = () => ({
  data: { id: 'profile-1' }, error: null
})
let mockOrderItemResponse: () => { data: unknown; error: unknown } = () => ({
  data: null, error: null
})
let mockUpsertResponse: () => { data: unknown; error: unknown } = () => ({
  data: {
    id: 'review-1',
    product_id: 'prod-1',
    profile_id: 'profile-1',
    rating: 5,
    comment: 'Great!',
    profiles: { full_name: 'Test User', email: 'test@test.com' }
  },
  error: null
})
let mockDeleteResponse: () => { data?: unknown; error: unknown } = () => ({ data: [{ id: 'item-1' }], error: null })
let mockRpcResponse: () => { error: unknown } = () => ({ error: null })

const mockSupabase = {
  auth: {
    getUser: vi.fn(async () => ({ data: { user: mockUser }, error: null }))
  },
  from: vi.fn((table: string) => {
    if (table === 'profiles') {
      return {
        select: () => ({
          eq: () => ({
            single: async () => mockProfileResponse(),
            maybeSingle: async () => mockProfileResponse()
          })
        })
      }
    }
    if (table === 'order_items') {
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              in: () => ({
                limit: () => ({
                  maybeSingle: async () => mockOrderItemResponse()
                })
              })
            })
          })
        })
      }
    }
    if (table === 'product_reviews') {
      return {
        upsert: () => ({
          select: () => ({
            single: async () => mockUpsertResponse()
          })
        }),
        delete: () => ({
          eq: () => ({
            eq: () => {
              const res = Promise.resolve(mockDeleteResponse()) as any
              res.select = vi.fn().mockResolvedValue(mockDeleteResponse())
              return res
            }
          })
        })
      }
    }
    if (table === 'products') {
      return {
        delete: () => ({
          eq: () => {
            const res = Promise.resolve(mockDeleteResponse()) as any
            res.select = vi.fn().mockResolvedValue(mockDeleteResponse())
            return res
          }
        }),
        insert: (data: any) => ({
          select: () => ({
            single: async () => ({ data: { id: 'prod-new', ...data }, error: null })
          })
        }),
        update: (data: any) => ({
          eq: () => ({
            select: () => ({
              single: async () => ({ data: { id: 'prod-1', ...data }, error: null })
            })
          })
        })
      }
    }
    return {}
  }),
  rpc: vi.fn(async () => mockRpcResponse())
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => mockSupabase)
}))

import {
  checkVerifiedPurchase,
  submitProductReview,
  deleteProductReview,
  incrementProductViews,
  deleteProduct,
  createProduct,
  updateProduct,
} from '../store.service'

describe('Store Domain Service — Unit Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = { id: 'user-owner-1' }
    mockProfileResponse = () => ({ data: { id: 'profile-1' }, error: null })
    mockOrderItemResponse = () => ({ data: null, error: null })
    mockUpsertResponse = () => ({
      data: {
        id: 'review-1', product_id: 'prod-1', profile_id: 'profile-1',
        rating: 5, comment: 'Great!',
        profiles: { full_name: 'Test User', email: 'test@test.com' }
      },
      error: null
    })
    mockDeleteResponse = () => ({ error: null })
    mockRpcResponse = () => ({ error: null })
  })

  // ─── checkVerifiedPurchase ──────────────────────────────────────────────
  describe('checkVerifiedPurchase', () => {
    it('returns isVerified: false when user has no paid order for product', async () => {
      mockOrderItemResponse = () => ({ data: null, error: null })
      const result = await checkVerifiedPurchase('prod-1')
      expect(result.isVerified).toBe(false)
    })

    it('returns isVerified: true when user has a paid/completed order', async () => {
      mockOrderItemResponse = () => ({ data: { id: 'order-item-1' }, error: null })
      const result = await checkVerifiedPurchase('prod-1')
      expect(result.isVerified).toBe(true)
    })

    it('returns isVerified: false when user is not authenticated', async () => {
      mockUser = null
      const result = await checkVerifiedPurchase('prod-1')
      expect(result.isVerified).toBe(false)
    })

    it('returns isVerified: false when productId is empty', async () => {
      const result = await checkVerifiedPurchase('')
      expect(result.isVerified).toBe(false)
    })
  })

  // ─── submitProductReview ────────────────────────────────────────────────
  describe('submitProductReview', () => {
    beforeEach(() => {
      // Ensure verified purchase by default
      mockOrderItemResponse = () => ({ data: { id: 'order-item-1' }, error: null })
    })

    it('succeeds when owner has verified purchase and valid rating', async () => {
      const result = await submitProductReview({ productId: 'prod-1', rating: 5, comment: 'Great!' })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toBeDefined()
      }
    })

    it('rejects with invalid rating (< 1)', async () => {
      const result = await submitProductReview({ productId: 'prod-1', rating: 0 })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toMatch(/inválidos/i)
      }
    })

    it('rejects with invalid rating (> 5)', async () => {
      const result = await submitProductReview({ productId: 'prod-1', rating: 6 })
      expect(result.success).toBe(false)
    })

    it('rejects when user is not authenticated', async () => {
      mockUser = null
      const result = await submitProductReview({ productId: 'prod-1', rating: 5 })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toMatch(/autenticado/i)
      }
    })

    it('rejects when user has not purchased the product (Anti-BFF)', async () => {
      mockOrderItemResponse = () => ({ data: null, error: null })
      const result = await submitProductReview({ productId: 'prod-1', rating: 4 })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toMatch(/comprado/i)
      }
    })
  })

  // ─── deleteProductReview ────────────────────────────────────────────────
  describe('deleteProductReview', () => {
    it('succeeds when owner deletes their own review', async () => {
      const result = await deleteProductReview('prod-1')
      expect(result.success).toBe(true)
    })

    it('rejects when user is not authenticated', async () => {
      mockUser = null
      const result = await deleteProductReview('prod-1')
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toMatch(/autenticado/i)
      }
    })

    it('returns error when DB delete fails', async () => {
      mockDeleteResponse = () => ({ error: { message: 'Delete constraint error' } })
      const result = await deleteProductReview('prod-1')
      expect(result.success).toBe(false)
    })

    it('returns error when 0 rows are affected (anti-false-positive)', async () => {
      mockDeleteResponse = () => ({ data: [], error: null })
      const result = await deleteProductReview('prod-1')
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toMatch(/no se encontró la valoración/i)
      }
    })
  })

  // ─── deleteProduct ──────────────────────────────────────────────────────
  describe('deleteProduct', () => {
    it('succeeds when superadmin deletes a product', async () => {
      mockProfileResponse = () => ({ data: { role: 'superadmin' }, error: null })
      mockDeleteResponse = () => ({ data: [{ id: 'prod-1' }], error: null })
      const result = await deleteProduct('prod-1')
      expect(result.success).toBe(true)
    })

    it('rejects when non-admin user attempts deletion', async () => {
      mockProfileResponse = () => ({ data: { role: 'pet_owner' }, error: null })
      const result = await deleteProduct('prod-1')
      expect(result.success).toBe(false)
      expect(result.error).toMatch(/permiso denegado/i)
    })

    it('detects 0 affected rows and returns error (anti-false-positive)', async () => {
      mockProfileResponse = () => ({ data: { role: 'superadmin' }, error: null })
      mockDeleteResponse = () => ({ data: [], error: null })
      const result = await deleteProduct('non-existent-id')
      expect(result.success).toBe(false)
      expect(result.error).toMatch(/producto no encontrado/i)
    })
  })

  // ─── createProduct ──────────────────────────────────────────────────────
  describe('createProduct', () => {
    it('succeeds for superadmin with valid data', async () => {
      mockProfileResponse = () => ({ data: { role: 'superadmin' }, error: null })
      const result = await createProduct({
        name: 'Champú para perro',
        price: 15.5,
        category: 'Higiene',
        species: 'dog',
        is_active: true
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data?.name).toBe('Champú para perro')
      }
    })

    it('rejects invalid payload with negative price', async () => {
      mockProfileResponse = () => ({ data: { role: 'superadmin' }, error: null })
      const result = await createProduct({
        name: 'Champú',
        price: -5,
        category: 'Higiene',
        species: 'dog',
        is_active: true
      })
      expect(result.success).toBe(false)
      expect(result.error).toMatch(/precio/i)
    })
  })

  // ─── updateProduct ──────────────────────────────────────────────────────
  describe('updateProduct', () => {
    it('succeeds for superadmin with valid patch', async () => {
      mockProfileResponse = () => ({ data: { role: 'superadmin' }, error: null })
      const result = await updateProduct('prod-1', { price: 20 })
      expect(result.success).toBe(true)
    })

    it('rejects invalid patch with negative price', async () => {
      mockProfileResponse = () => ({ data: { role: 'superadmin' }, error: null })
      const result = await updateProduct('prod-1', { price: -10 })
      expect(result.success).toBe(false)
      expect(result.error).toMatch(/precio/i)
    })
  })

  // ─── incrementProductViews ──────────────────────────────────────────────
  describe('incrementProductViews', () => {
    it('calls RPC with the given product ID', async () => {
      await incrementProductViews('prod-1')
      expect(mockSupabase.rpc).toHaveBeenCalledWith('increment_product_views', { prod_id: 'prod-1' })
    })

    it('does nothing when productId is empty', async () => {
      await incrementProductViews('')
      expect(mockSupabase.rpc).not.toHaveBeenCalled()
    })
  })
})

