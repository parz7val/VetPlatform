import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  getOwnerPlanOverview,
  updateOwnerPlan,
  calculatePlanPrice,
  createPlanPaymentIntent,
  confirmPlanPayment,
} from '../plans.service'

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(),
}))

import { createAdminClient } from '@/lib/supabase/admin'

describe('Owner Plans Service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns default basic plan and 0 pets when user has no plan assigned', async () => {
    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === 'profiles') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: 'prof_1', user_plan_id: null }, error: null }),
              }),
            }),
          }
        }
        if (table === 'pets') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockResolvedValue({ count: 1, error: null }),
              }),
            }),
          }
        }
        if (table === 'user_plans') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                order: vi.fn().mockResolvedValue({
                  data: [
                    {
                      id: 'plan_starter',
                      name: 'Plan Básico / Starter',
                      price_per_seat: 0,
                      features: ['1 Mascota'],
                      permissions: { max_pets: 1, telemedicine_calls: 0 },
                      is_active: true,
                      sort_order: 1,
                    },
                    {
                      id: 'plan_pro',
                      name: 'Plan Pro / Pet Care Familiar',
                      price_per_seat: 9.99,
                      features: ['3 Mascotas'],
                      permissions: { max_pets: 3, telemedicine_calls: 2 },
                      is_active: true,
                      sort_order: 2,
                    },
                  ],
                  error: null,
                }),
              }),
            }),
          }
        }
        return {}
      }),
    }
    vi.mocked(createAdminClient).mockReturnValue(mockAdmin as any)

    const overview = await getOwnerPlanOverview('prof_1')
    expect(overview.currentPlan.name).toContain('Plan Básico')
    expect(overview.currentPlan.isDefault).toBe(true)
    expect(overview.activePetsCount).toBe(1)
    expect(overview.availablePlans).toHaveLength(2)
  })

  it('returns assigned Pro plan when profile has user_plan_id', async () => {
    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === 'profiles') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: 'prof_1', user_plan_id: 'plan_pro' }, error: null }),
              }),
            }),
          }
        }
        if (table === 'pets') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockResolvedValue({ count: 2, error: null }),
              }),
            }),
          }
        }
        if (table === 'user_plans') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                order: vi.fn().mockResolvedValue({
                  data: [
                    {
                      id: 'plan_starter',
                      name: 'Plan Básico / Starter',
                      price_per_seat: 0,
                      features: ['1 Mascota'],
                      permissions: { max_pets: 1, telemedicine_calls: 0 },
                      is_active: true,
                      sort_order: 1,
                    },
                    {
                      id: 'plan_pro',
                      name: 'Plan Pro / Pet Care Familiar',
                      price_per_seat: 9.99,
                      features: ['3 Mascotas'],
                      permissions: { max_pets: 3, telemedicine_calls: 2 },
                      is_active: true,
                      sort_order: 2,
                    },
                  ],
                  error: null,
                }),
              }),
            }),
          }
        }
        return {}
      }),
    }
    vi.mocked(createAdminClient).mockReturnValue(mockAdmin as any)

    const overview = await getOwnerPlanOverview('prof_1')
    expect(overview.currentPlan.name).toContain('Plan Pro')
    expect(overview.currentPlan.isDefault).toBe(false)
    expect(overview.currentPlan.id).toBe('plan_pro')
    expect(overview.activePetsCount).toBe(2)
  })

  it('updates profile user_plan_id with anti-BOLA validation', async () => {
    const mockUpdate = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ error: null }),
    })

    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === 'user_plans') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: {
                      id: 'plan_premium',
                      name: 'Plan Premium',
                      price_per_seat: 19.99,
                      features: ['Mascotas ilimitadas'],
                      permissions: { max_pets: 999 },
                      is_active: true,
                      sort_order: 3,
                    },
                    error: null,
                  }),
                }),
              }),
            }),
          }
        }
        if (table === 'profiles') {
          return {
            update: mockUpdate,
          }
        }
        return {}
      }),
    }
    vi.mocked(createAdminClient).mockReturnValue(mockAdmin as any)

    const result = await updateOwnerPlan('prof_1', 'plan_premium')
    expect(result.success).toBe(true)
    expect(result.updatedPlan?.name).toBe('Plan Premium')
    expect(mockUpdate).toHaveBeenCalledWith({ user_plan_id: 'plan_premium' })
  })

  it('rejects update when target plan does not exist or is inactive', async () => {
    const mockAdmin = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: null, error: new Error('Not found') }),
            }),
          }),
        }),
      }),
    }
    vi.mocked(createAdminClient).mockReturnValue(mockAdmin as any)

    const result = await updateOwnerPlan('prof_1', 'non-existent')
    expect(result.success).toBe(false)
    expect(result.error).toContain('no existe')
  })

  describe('calculatePlanPrice', () => {
    it('returns 0 for free plan', () => {
      expect(calculatePlanPrice({ price_per_seat: 0 }, 'monthly')).toBe(0)
      expect(calculatePlanPrice({ price_per_seat: 0 }, 'annual')).toBe(0)
    })

    it('returns base price for monthly billing', () => {
      expect(calculatePlanPrice({ price_per_seat: 9.99 }, 'monthly')).toBe(9.99)
    })

    it('applies 20% discount on 12 months for annual billing', () => {
      // 9.99 * 12 * 0.8 = 95.904 -> 95.9
      expect(calculatePlanPrice({ price_per_seat: 9.99 }, 'annual')).toBe(95.9)
      // 19.99 * 12 * 0.8 = 191.904 -> 191.9
      expect(calculatePlanPrice({ price_per_seat: 19.99 }, 'annual')).toBe(191.9)
    })
  })

  describe('createPlanPaymentIntent', () => {
    it('returns isFree: true for 0€ plans without creating Stripe intent', async () => {
      const mockAdmin = {
        from: vi.fn((table: string) => {
          if (table === 'profiles') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({ data: { id: 'prof_1', is_tester: false, role: 'pet_owner' }, error: null }),
                }),
              }),
            }
          }
          if (table === 'user_plans') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({
                      data: { id: 'plan_starter', name: 'Starter', price_per_seat: 0, is_active: true },
                      error: null,
                    }),
                  }),
                }),
              }),
            }
          }
          return {}
        }),
      }
      vi.mocked(createAdminClient).mockReturnValue(mockAdmin as any)

      const result = await createPlanPaymentIntent('prof_1', 'plan_starter', 'monthly')
      expect(result.success).toBe(true)
      expect(result.isFree).toBe(true)
      expect(result.total).toBe(0)
    })
  })

  describe('confirmPlanPayment', () => {
    it('allows tester bypass when profile is_tester is true', async () => {
      const mockUpdate = vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null }),
      })

      const mockAdmin = {
        from: vi.fn((table: string) => {
          if (table === 'profiles') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({ data: { id: 'prof_1', is_tester: true, role: 'pet_owner' }, error: null }),
                }),
              }),
              update: mockUpdate,
            }
          }
          if (table === 'user_plans') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({
                      data: {
                        id: 'plan_pro',
                        name: 'Plan Pro',
                        price_per_seat: 9.99,
                        permissions: { max_pets: 3 },
                        features: ['3 mascotas'],
                        is_active: true,
                        sort_order: 2,
                      },
                      error: null,
                    }),
                  }),
                }),
              }),
            }
          }
          return {}
        }),
      }
      vi.mocked(createAdminClient).mockReturnValue(mockAdmin as any)

      const result = await confirmPlanPayment('prof_1', 'plan_pro', 'monthly', undefined, true)
      expect(result.success).toBe(true)
      expect(result.isTesterBypass).toBe(true)
      expect(mockUpdate).toHaveBeenCalledWith({ user_plan_id: 'plan_pro' })
    })

    it('rejects tester bypass when profile is not a tester or superadmin', async () => {
      const mockAdmin = {
        from: vi.fn((table: string) => {
          if (table === 'profiles') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({ data: { id: 'prof_real', is_tester: false, role: 'pet_owner' }, error: null }),
                }),
              }),
            }
          }
          if (table === 'user_plans') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({
                      data: { id: 'plan_pro', name: 'Plan Pro', price_per_seat: 9.99, is_active: true },
                      error: null,
                    }),
                  }),
                }),
              }),
            }
          }
          return {}
        }),
      }
      vi.mocked(createAdminClient).mockReturnValue(mockAdmin as any)

      const result = await confirmPlanPayment('prof_real', 'plan_pro', 'monthly', undefined, true)
      expect(result.success).toBe(false)
      expect(result.error).toContain('no autorizado')
    })
  })
})
