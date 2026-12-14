import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import * as redisModule from '@/lib/redis'
import * as supabaseServerModule from '@/lib/supabase/server'
import * as supabaseAdminModule from '@/lib/supabase/admin'

describe('TDD — Checkout Rate Limiting (Módulo 2)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('[RED 1] checkout devuelve 429 cuando se excede el límite de transacciones', async () => {
    vi.spyOn(supabaseServerModule, 'createClient').mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: 'user-123' } },
        }),
      },
    } as any)

    vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: { id: 'profile-123' } }),
          }),
        }),
      }),
    } as any)

    vi.spyOn(redisModule, 'checkRateLimit').mockResolvedValue({
      blocked: true,
      remaining: 0,
    })

    const { POST } = await import('@/app/api/checkout/route')
    const req = new NextRequest('http://localhost:3000/api/checkout', {
      method: 'POST',
      body: JSON.stringify({
        items: [{ productId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', quantity: 1 }],
        paymentMethod: 'credit_card',
      }),
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': '203.0.113.195',
      },
    })

    const res = await POST(req)
    expect(res.status).toBe(429)
    const json = await res.json()
    expect(json.error).toMatch(/l[ií]mite/i)
  })
})
