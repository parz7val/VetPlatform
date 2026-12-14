import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { GET, POST } from '../route'

vi.mock('@/lib/server-cache', () => ({
  getUserAndProfile: vi.fn(),
}))

vi.mock('@/services/owner/plans.service', () => ({
  getOwnerPlanOverview: vi.fn(),
  updateOwnerPlan: vi.fn(),
  createPlanPaymentIntent: vi.fn(),
  confirmPlanPayment: vi.fn(),
}))

import { getUserAndProfile } from '@/lib/server-cache'
import {
  getOwnerPlanOverview,
  createPlanPaymentIntent,
  confirmPlanPayment,
} from '@/services/owner/plans.service'

describe('/api/owner/plans Route Handler', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('GET', () => {
    it('returns 401 when user is not authenticated', async () => {
      vi.mocked(getUserAndProfile).mockResolvedValue({ user: null, profile: null } as any)

      const res = await GET()
      const json = await res.json()

      expect(res.status).toBe(401)
      expect(json.error).toBe('No autorizado')
    })

    it('returns overview successfully when user is authenticated', async () => {
      vi.mocked(getUserAndProfile).mockResolvedValue({
        user: { id: 'usr_1' },
        profile: { id: 'prof_1', role: 'pet_owner' },
      } as any)

      vi.mocked(getOwnerPlanOverview).mockResolvedValue({
        currentPlan: { id: 'p1', name: 'Plan Básico', price: 0, permissions: {} as any, isDefault: true },
        activePetsCount: 1,
        availablePlans: [],
      })

      const res = await GET()
      const json = await res.json()

      expect(res.status).toBe(200)
      expect(json.overview.currentPlan.name).toBe('Plan Básico')
      expect(getOwnerPlanOverview).toHaveBeenCalledWith('prof_1')
    })
  })

  describe('POST', () => {
    it('returns 401 when user is not authenticated', async () => {
      vi.mocked(getUserAndProfile).mockResolvedValue({ user: null, profile: null } as any)

      const req = new NextRequest('http://localhost:3000/api/owner/plans', {
        method: 'POST',
        body: JSON.stringify({ planId: 'plan_pro' }),
      })

      const res = await POST(req)
      const json = await res.json()

      expect(res.status).toBe(401)
      expect(json.error).toBe('No autorizado')
    })

    it('returns 400 when planId is missing or empty', async () => {
      vi.mocked(getUserAndProfile).mockResolvedValue({
        user: { id: 'usr_1' },
        profile: { id: 'prof_1', role: 'pet_owner' },
      } as any)

      const req = new NextRequest('http://localhost:3000/api/owner/plans', {
        method: 'POST',
        body: JSON.stringify({}),
      })

      const res = await POST(req)
      const json = await res.json()

      expect(res.status).toBe(400)
      expect(json.error).toContain('plan es obligatorio')
    })

    it('returns 200 on successful plan change (action: confirm / default)', async () => {
      vi.mocked(getUserAndProfile).mockResolvedValue({
        user: { id: 'usr_1' },
        profile: { id: 'prof_1', role: 'pet_owner' },
      } as any)

      vi.mocked(confirmPlanPayment).mockResolvedValue({
        success: true,
        updatedPlan: { id: 'plan_pro', name: 'Plan Pro' } as any,
      })

      const req = new NextRequest('http://localhost:3000/api/owner/plans', {
        method: 'POST',
        body: JSON.stringify({ planId: 'plan_pro' }),
      })

      const res = await POST(req)
      const json = await res.json()

      expect(res.status).toBe(200)
      expect(json.success).toBe(true)
      expect(json.updatedPlan.name).toBe('Plan Pro')
      expect(confirmPlanPayment).toHaveBeenCalledWith('prof_1', 'plan_pro', 'monthly')
    })

    it('returns payment intent details when action is intent', async () => {
      vi.mocked(getUserAndProfile).mockResolvedValue({
        user: { id: 'usr_1' },
        profile: { id: 'prof_1', role: 'pet_owner', is_tester: true },
      } as any)

      vi.mocked(createPlanPaymentIntent).mockResolvedValue({
        success: true,
        isFree: false,
        clientSecret: 'pi_test_secret_123',
        paymentIntentId: 'pi_test_123',
        total: 9.99,
        isTester: true,
      })

      const req = new NextRequest('http://localhost:3000/api/owner/plans', {
        method: 'POST',
        body: JSON.stringify({ action: 'intent', planId: 'plan_pro', billingPeriod: 'monthly' }),
      })

      const res = await POST(req)
      const json = await res.json()

      expect(res.status).toBe(200)
      expect(json.success).toBe(true)
      expect(json.clientSecret).toBe('pi_test_secret_123')
      expect(json.isTester).toBe(true)
      expect(createPlanPaymentIntent).toHaveBeenCalledWith('prof_1', 'plan_pro', 'monthly')
    })

    it('supports tester bypass when confirming paid plan', async () => {
      vi.mocked(getUserAndProfile).mockResolvedValue({
        user: { id: 'usr_1' },
        profile: { id: 'prof_1', role: 'pet_owner', is_tester: true },
      } as any)

      vi.mocked(confirmPlanPayment).mockResolvedValue({
        success: true,
        updatedPlan: { id: 'plan_premium', name: 'Plan Premium' } as any,
        isTesterBypass: true,
      })

      const req = new NextRequest('http://localhost:3000/api/owner/plans', {
        method: 'POST',
        body: JSON.stringify({
          action: 'confirm',
          planId: 'plan_premium',
          billingPeriod: 'annual',
          isTesterBypass: true,
        }),
      })

      const res = await POST(req)
      const json = await res.json()

      expect(res.status).toBe(200)
      expect(json.success).toBe(true)
      expect(json.isTesterBypass).toBe(true)
      expect(confirmPlanPayment).toHaveBeenCalledWith('prof_1', 'plan_premium', 'annual', undefined, true)
    })
  })
})
