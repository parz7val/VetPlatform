import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  getActivePromoBanners,
  trackBannerEvent,
} from '../marketingBanners.service'

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(),
}))

import { createAdminClient } from '@/lib/supabase/admin'

describe('marketingBanners.service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('filters active banners by placementLocation in fallback mode', async () => {
    // Mock DB error to test fallback filtering
    ;(createAdminClient as any).mockReturnValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: null, error: new Error('Table not ready') }),
      }),
    })

    const banners = await getActivePromoBanners('dashboard_owner')
    expect(banners.length).toBeGreaterThan(0)
    for (const banner of banners) {
      expect(banner.placementLocation).toBe('dashboard_owner')
    }
  })

  it('invokes increment_banner_metric RPC during trackBannerEvent', async () => {
    const mockRpc = vi.fn().mockResolvedValue({ data: true, error: null })
    ;(createAdminClient as any).mockReturnValue({
      rpc: mockRpc,
    })

    const result = await trackBannerEvent('banner-plan-salud', 'view')
    expect(result).toBe(true)
    expect(mockRpc).toHaveBeenCalledWith('increment_banner_metric', {
      p_banner_id: 'banner-plan-salud',
      p_metric_type: 'view',
    })
  })

  it('falls back to direct update when RPC is unavailable', async () => {
    const mockUpdate = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ data: null, error: null }),
    })
    ;(createAdminClient as any).mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ data: null, error: { message: 'function does not exist' } }),
      from: vi.fn().mockReturnValue({
        update: mockUpdate,
      }),
    })

    const result = await trackBannerEvent('banner-plan-salud', 'click')
    expect(result).toBe(true)
    expect(mockUpdate).toHaveBeenCalled()
  })
})
