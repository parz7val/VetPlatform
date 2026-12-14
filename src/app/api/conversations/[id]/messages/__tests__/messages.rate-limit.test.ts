import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import * as redisModule from '@/lib/redis'
import * as supabaseServerModule from '@/lib/supabase/server'
import * as supabaseAdminModule from '@/lib/supabase/admin'

describe('TDD — Chat Messages Rate Limiting (Módulo 4)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('[RED 1] messages POST devuelve 429 cuando se excede el límite de mensajes por minuto', async () => {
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
            single: vi.fn().mockResolvedValue({ data: { id: 'profile-123', full_name: 'User', role: 'pet_owner' } }),
          }),
        }),
      }),
    } as any)

    vi.spyOn(redisModule, 'checkRateLimit').mockResolvedValue({
      blocked: true,
      remaining: 0,
    })

    const { POST } = await import('@/app/api/conversations/[id]/messages/route')
    const req = new NextRequest('http://localhost:3000/api/conversations/conv-123/messages', {
      method: 'POST',
      body: JSON.stringify({ body: 'Hola Dr.' }),
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': '203.0.113.195',
      },
    })

    const res = await POST(req, { params: Promise.resolve({ id: 'conv-123' }) })
    expect(res.status).toBe(429)
    const json = await res.json()
    expect(json.error).toMatch(/l[ií]mite/i)
  })
})
