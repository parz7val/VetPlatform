import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import * as redisModule from '@/lib/redis'
import * as supabaseServerModule from '@/lib/supabase/server'
import * as supabaseAdminModule from '@/lib/supabase/admin'

describe('TDD — File Upload Rate Limiting (Módulo 3)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('[RED 1] files/upload devuelve 429 cuando el usuario excede el límite de subidas', async () => {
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
            single: vi.fn().mockResolvedValue({ data: { id: 'profile-123', role: 'pet_owner' } }),
          }),
        }),
      }),
    } as any)

    vi.spyOn(redisModule, 'checkRateLimit').mockResolvedValue({
      blocked: true,
      remaining: 0,
    })

    const formData = new FormData()
    const blob = new Blob(['sample-data'], { type: 'application/pdf' })
    formData.append('file', blob, 'sample.pdf')
    formData.append('pet_id', 'pet-123')

    const { POST } = await import('@/app/api/files/upload/route')
    const req = new NextRequest('http://localhost:3000/api/files/upload', {
      method: 'POST',
      body: formData,
      headers: {
        'x-forwarded-for': '203.0.113.195',
      },
    })

    const res = await POST(req)
    expect(res.status).toBe(429)
    const json = await res.json()
    expect(json.error).toMatch(/l[ií]mite/i)
  })
})
