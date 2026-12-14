import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import * as redisModule from '@/lib/redis'

describe('TDD — Password Recovery Rate Limiting (Módulo 1)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('[RED 1] forgot-password devuelve 429 cuando el rate limit es excedido', async () => {
    vi.spyOn(redisModule, 'checkRateLimit').mockResolvedValue({
      blocked: true,
      remaining: 0,
    })

    const { POST } = await import('@/app/api/auth/forgot-password/route')
    const req = new NextRequest('http://localhost:3000/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: 'target@example.com' }),
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': '203.0.113.195',
      },
    })

    const res = await POST(req)
    expect(res.status).toBe(429)
    const json = await res.json()
    expect(json.error).toMatch(/demasiad/i)
  })

  it('[RED 2] reset-password devuelve 429 cuando el rate limit es excedido', async () => {
    vi.spyOn(redisModule, 'checkRateLimit').mockResolvedValue({
      blocked: true,
      remaining: 0,
    })

    const { POST } = await import('@/app/api/auth/reset-password/route')
    const req = new NextRequest('http://localhost:3000/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({
        token: 'valid.jwt.token',
        code: '123456',
        newPassword: 'Password123!',
      }),
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': '203.0.113.195',
      },
    })

    const res = await POST(req)
    expect(res.status).toBe(429)
    const json = await res.json()
    expect(json.error).toMatch(/demasiad/i)
  })
})
