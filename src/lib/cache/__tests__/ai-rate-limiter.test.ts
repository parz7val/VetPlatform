import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { redis, getRedisClient, resetRedisClient } from '@/lib/redis'

const originalEnv = process.env

describe('TDD — AI Rate Limiter (Área A)', () => {
  beforeEach(() => {
    process.env = { ...originalEnv }
    resetRedisClient()
    vi.restoreAllMocks()
  })
  afterEach(() => {
    process.env = originalEnv
    resetRedisClient()
    vi.restoreAllMocks()
  })

  it('[RED 1] debe permitir la primera llamada (limited: false)', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    
    vi.spyOn(redis, 'zadd').mockResolvedValue(1)
    vi.spyOn(redis, 'zremrangebyscore').mockResolvedValue(0)
    vi.spyOn(redis, 'zcard').mockResolvedValue(1)
    vi.spyOn(redis, 'expire').mockResolvedValue(1)
    const { checkAiRateLimit } = await import('@/lib/cache/aiRateLimiter')
    const result = await checkAiRateLimit('vet-chat', 'profile-abc')
    expect(result.limited).toBe(false)
    expect(result.remaining).toBeGreaterThanOrEqual(0)
  })

  it('[RED 2] debe permitir llamadas hasta el límite exacto (14/15 vet-chat)', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    
    vi.spyOn(redis, 'zadd').mockResolvedValue(1)
    vi.spyOn(redis, 'zremrangebyscore').mockResolvedValue(0)
    vi.spyOn(redis, 'zcard').mockResolvedValue(14)
    vi.spyOn(redis, 'expire').mockResolvedValue(1)
    const { checkAiRateLimit } = await import('@/lib/cache/aiRateLimiter')
    const result = await checkAiRateLimit('vet-chat', 'profile-abc')
    expect(result.limited).toBe(false)
    expect(result.remaining).toBe(1)
  })

  it('[RED 3] debe bloquear la llamada en límite+1 con reason: limit_exceeded', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    
    vi.spyOn(redis, 'zadd').mockResolvedValue(1)
    vi.spyOn(redis, 'zremrangebyscore').mockResolvedValue(0)
    vi.spyOn(redis, 'zcard').mockResolvedValue(16)
    vi.spyOn(redis, 'expire').mockResolvedValue(1)
    const { checkAiRateLimit } = await import('@/lib/cache/aiRateLimiter')
    const result = await checkAiRateLimit('vet-chat', 'profile-abc')
    expect(result.limited).toBe(true)
    expect(result.reason).toBe('limit_exceeded')
    expect(result.remaining).toBe(0)
    expect(typeof result.retryAfter).toBe('number')
    expect(result.retryAfter).toBeGreaterThan(0)
  })

  it('[RED 4] debe devolver redis_unavailable si Redis no está configurado (fail-closed)', async () => {
    delete process.env.REDIS_URL
    
    vi.restoreAllMocks()
    expect(getRedisClient()).toBeNull()
    const { checkAiRateLimit } = await import('@/lib/cache/aiRateLimiter')
    const result = await checkAiRateLimit('vet-chat', 'profile-abc')
    expect(result.limited).toBe(true)
    expect(result.reason).toBe('redis_unavailable')
  })

  it('[RED 5] ZREMRANGEBYSCORE elimina entradas antiguas antes de contar', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    
    const zremSpy = vi.spyOn(redis, 'zremrangebyscore').mockResolvedValue(10)
    vi.spyOn(redis, 'zadd').mockResolvedValue(1)
    vi.spyOn(redis, 'zcard').mockResolvedValue(3)
    vi.spyOn(redis, 'expire').mockResolvedValue(1)
    const { checkAiRateLimit } = await import('@/lib/cache/aiRateLimiter')
    const result = await checkAiRateLimit('vet-chat', 'profile-abc')
    expect(zremSpy).toHaveBeenCalledOnce()
    const [, min] = zremSpy.mock.calls[0]
    expect(min).toBe(0)
    expect(result.limited).toBe(false)
    expect(result.remaining).toBe(12)
  })

  it('[RED 6] draft tiene límite de 5 req/min (más restrictivo que vet-chat)', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    
    vi.spyOn(redis, 'zadd').mockResolvedValue(1)
    vi.spyOn(redis, 'zremrangebyscore').mockResolvedValue(0)
    vi.spyOn(redis, 'zcard').mockResolvedValue(6)
    vi.spyOn(redis, 'expire').mockResolvedValue(1)
    const { checkAiRateLimit } = await import('@/lib/cache/aiRateLimiter')
    const result = await checkAiRateLimit('draft', 'profile-abc')
    expect(result.limited).toBe(true)
    expect(result.reason).toBe('limit_exceeded')
  })

  it('[RED 6b] agent-chat tiene límite de 10 req/min', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    
    vi.spyOn(redis, 'zadd').mockResolvedValue(1)
    vi.spyOn(redis, 'zremrangebyscore').mockResolvedValue(0)
    vi.spyOn(redis, 'zcard').mockResolvedValue(10)
    vi.spyOn(redis, 'expire').mockResolvedValue(1)
    const { checkAiRateLimit } = await import('@/lib/cache/aiRateLimiter')
    const result = await checkAiRateLimit('agent-chat', 'profile-abc')
    expect(result.limited).toBe(false)
    expect(result.remaining).toBe(0)
  })

  it('[RED 7] respuesta incluye limit, remaining y retryAfter cuando limitado', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    
    vi.spyOn(redis, 'zadd').mockResolvedValue(1)
    vi.spyOn(redis, 'zremrangebyscore').mockResolvedValue(0)
    vi.spyOn(redis, 'zcard').mockResolvedValue(20)
    vi.spyOn(redis, 'expire').mockResolvedValue(1)
    const { checkAiRateLimit } = await import('@/lib/cache/aiRateLimiter')
    const result = await checkAiRateLimit('vet-chat', 'profile-abc')
    expect(result.limited).toBe(true)
    expect(typeof result.limit).toBe('number')
    expect(result.limit).toBe(15)
    expect(result.remaining).toBe(0)
    expect(typeof result.retryAfter).toBe('number')
  })

  it('[RED 8] la clave Redis incluye el profileId — usuarios aislados entre sí', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    
    const zaddSpy = vi.spyOn(redis, 'zadd').mockResolvedValue(1)
    vi.spyOn(redis, 'zremrangebyscore').mockResolvedValue(0)
    vi.spyOn(redis, 'zcard').mockResolvedValue(1)
    vi.spyOn(redis, 'expire').mockResolvedValue(1)
    const { checkAiRateLimit } = await import('@/lib/cache/aiRateLimiter')
    await checkAiRateLimit('vet-chat', 'profile-AAA')
    await checkAiRateLimit('vet-chat', 'profile-BBB')
    const keys = zaddSpy.mock.calls.map(call => call[0])
    expect(keys[0]).toContain('profile-AAA')
    expect(keys[1]).toContain('profile-BBB')
    expect(keys[0]).not.toBe(keys[1])
  })
})
