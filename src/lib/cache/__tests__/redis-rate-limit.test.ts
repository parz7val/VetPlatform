import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { redis, resetRedisClient, checkRateLimit, RATE_LIMIT_LUA_SCRIPT } from '@/lib/redis'

describe('Redis Atomic Rate Limiting (checkRateLimit via Lua Script)', () => {
  const originalEnv = process.env

  beforeEach(() => {
    process.env = { ...originalEnv, REDIS_URL: 'redis://127.0.0.1:6379' }
    resetRedisClient()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    process.env = originalEnv
    resetRedisClient()
    vi.restoreAllMocks()
  })

  it('ejecuta RATE_LIMIT_LUA_SCRIPT de forma atómica vía redis.eval y permite peticiones dentro del límite', async () => {
    const evalSpy = vi.spyOn(redis, 'eval').mockResolvedValue(3)

    const res = await checkRateLimit({
      email: 'owner@test.com',
      maxRequests: 5,
      windowSeconds: 60,
    })

    expect(evalSpy).toHaveBeenCalledWith(
      RATE_LIMIT_LUA_SCRIPT,
      1,
      'rate:auth:owner@test.com',
      60
    )
    expect(res.blocked).toBe(false)
    expect(res.remaining).toBe(2)
  })

  it('bloquea la petición si el contador devuelto por Lua supera el umbral máximo', async () => {
    vi.spyOn(redis, 'eval').mockResolvedValue(6)

    const res = await checkRateLimit({
      ip: '203.0.113.195',
      maxRequests: 5,
      windowSeconds: 300,
    })

    expect(res.blocked).toBe(true)
    expect(res.remaining).toBe(0)
  })
})
