import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  CANONICAL_PLANS,
  DEFAULT_BASIC_PERMISSIONS,
  getUserPlanPermissions
} from '../plan-permissions.service'

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn()
}))

import { createAdminClient } from '@/lib/supabase/admin'

describe('PlanPermissions Service & Feature Gating', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should define the 3 canonical plans with correct limits and features', () => {
    expect(CANONICAL_PLANS).toHaveLength(5)

    const [starter, pro, premium, mobileMonthly, mobileAnnual] = CANONICAL_PLANS

    expect(starter.name).toContain('Básico')
    expect(starter.price_per_seat).toBe(0)
    expect(starter.permissions.max_pets).toBe(1)
    expect(starter.permissions.telemedicine_calls).toBe(0)
    expect(starter.permissions.emergency_24_7).toBe(false)
    expect(starter.permissions.store_discount_pct).toBe(0)

    expect(pro.name).toContain('Pro')
    expect(pro.price_per_seat).toBe(9.99)
    expect(pro.permissions.max_pets).toBe(3)
    expect(pro.permissions.telemedicine_calls).toBe(2)
    expect(pro.permissions.store_discount_pct).toBe(5)
    expect(pro.permissions.export_pdf).toBe(true)

    expect(premium.name).toContain('Premium')
    expect(premium.price_per_seat).toBe(19.99)
    expect(premium.permissions.max_pets).toBe(999)
    expect(premium.permissions.telemedicine_calls).toBe(999)
    expect(premium.permissions.emergency_24_7).toBe(true)
    expect(premium.permissions.store_discount_pct).toBe(15)

    expect(mobileMonthly.name).toContain('APK')
    expect(mobileMonthly.platform).toBe('mobile_apk')
    expect(mobileMonthly.billing_provider).toBe('revenuecat')
    expect(mobileMonthly.product_id).toBe('vetplatform_tutor_monthly')
    expect(mobileMonthly.price_per_seat).toBe(4.99)

    expect(mobileAnnual.name).toContain('APK')
    expect(mobileAnnual.platform).toBe('mobile_apk')
    expect(mobileAnnual.billing_provider).toBe('revenuecat')
    expect(mobileAnnual.product_id).toBe('vetplatform_tutor_annual')
    expect(mobileAnnual.price_per_seat).toBe(39.99)
  })

  it('should return default basic permissions when profile has no user_plan_id', async () => {
    const mockAdmin = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: { user_plan_id: null }, error: null })
          })
        })
      })
    }
    vi.mocked(createAdminClient).mockReturnValue(mockAdmin as any)

    const res = await getUserPlanPermissions('user-123')
    expect(res.planName).toContain('Plan Básico')
    expect(res.permissions).toEqual(DEFAULT_BASIC_PERMISSIONS)
    expect(res.price).toBe(0)
  })

  it('should return merged plan permissions when user is assigned to a Pro plan', async () => {
    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === 'profiles') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { user_plan_id: 'plan-pro-id' }, error: null })
              })
            })
          }
        }
        if (table === 'user_plans') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: {
                    name: 'Plan Pro / Pet Care Familiar',
                    price_per_seat: 9.99,
                    permissions: {
                      max_pets: 3,
                      telemedicine_calls: 2,
                      ai_assistant: true,
                      emergency_24_7: false,
                      store_discount_pct: 5,
                      export_pdf: true,
                      automated_reminders: true
                    }
                  },
                  error: null
                })
              })
            })
          }
        }
        return {}
      })
    }
    vi.mocked(createAdminClient).mockReturnValue(mockAdmin as any)

    const res = await getUserPlanPermissions('user-123')
    expect(res.planName).toBe('Plan Pro / Pet Care Familiar')
    expect(res.permissions.max_pets).toBe(3)
    expect(res.permissions.store_discount_pct).toBe(5)
    expect(res.price).toBe(9.99)
  })

  it('should apply active override and custom permissions when unexpired', async () => {
    const futureDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString()
    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === 'profiles') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: { id: 'prof-1', user_id: 'auth-user-1', user_plan_id: null },
                  error: null
                })
              })
            })
          }
        }
        if (table === 'user_plan_overrides') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    user_plan_id: 'override-plan-id',
                    trial_ends_at: futureDate,
                    custom_permissions: { emergency_24_7: true, max_pets: 5 }
                  },
                  error: null
                })
              })
            })
          }
        }
        if (table === 'user_plans') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: {
                    name: 'Plan VIP Override',
                    price_per_seat: 15.00,
                    permissions: { max_pets: 3, emergency_24_7: false }
                  },
                  error: null
                })
              })
            })
          }
        }
        return {}
      })
    }
    vi.mocked(createAdminClient).mockReturnValue(mockAdmin as any)

    const res = await getUserPlanPermissions('prof-1')
    expect(res.planName).toBe('Plan VIP Override')
    expect(res.permissions.max_pets).toBe(5) // Overridden by custom_permissions
    expect(res.permissions.emergency_24_7).toBe(true) // Overridden by custom_permissions
  })

  it('should ignore trial override if trial_ends_at has expired', async () => {
    const pastDate = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()
    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === 'profiles') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: { id: 'prof-2', user_id: 'auth-user-2', user_plan_id: null },
                  error: null
                })
              })
            })
          }
        }
        if (table === 'user_plan_overrides') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    user_plan_id: 'expired-plan-id',
                    trial_ends_at: pastDate,
                    custom_permissions: {}
                  },
                  error: null
                })
              })
            })
          }
        }
        return {}
      })
    }
    vi.mocked(createAdminClient).mockReturnValue(mockAdmin as any)

    const res = await getUserPlanPermissions('prof-2')
    // Defaults to basic plan because trial expired and base user_plan_id is null
    expect(res.planName).toBe('Plan Básico (Gratuito)')
  })
})
