import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '../route'

vi.mock('@/services/marketingBanners.service', () => ({
  trackBannerEvent: vi.fn().mockResolvedValue(true),
}))

import { trackBannerEvent } from '@/services/marketingBanners.service'

describe('/api/owner/promo-banners/track', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('records first event and calls service', async () => {
    const req = new NextRequest('http://localhost:3000/api/owner/promo-banners/track', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': '192.168.1.100',
      },
      body: JSON.stringify({ bannerId: 'banner-unique-1', action: 'click' }),
    })

    const res = await POST(req)
    const data = await res.json()

    expect(res.status).toBe(200)
    expect(data.success).toBe(true)
    expect(data.deduplicated).toBeUndefined()
    expect(trackBannerEvent).toHaveBeenCalledWith('banner-unique-1', 'click')
  })

  it('deduplicates rapid repeat event from same IP within cooldown window', async () => {
    const makeReq = () =>
      new NextRequest('http://localhost:3000/api/owner/promo-banners/track', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': '192.168.1.200',
        },
        body: JSON.stringify({ bannerId: 'banner-repeat', action: 'click' }),
      })

    // First call
    const res1 = await POST(makeReq())
    const data1 = await res1.json()
    expect(data1.success).toBe(true)
    expect(data1.deduplicated).toBeUndefined()

    // Immediate second call
    const res2 = await POST(makeReq())
    const data2 = await res2.json()
    expect(data2.success).toBe(true)
    expect(data2.deduplicated).toBe(true)
    // Only called the underlying service once
    expect(trackBannerEvent).toHaveBeenCalledTimes(1)
  })

  it('rejects invalid action or missing bannerId with 400', async () => {
    const req = new NextRequest('http://localhost:3000/api/owner/promo-banners/track', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ bannerId: '', action: 'invalid' }),
    })

    const res = await POST(req)
    expect(res.status).toBe(400)
  })
})
