import { describe, it, expect, vi } from 'vitest'
import {
  acquireConcurrencySlot,
  checkVoiceRateLimit,
  releaseConcurrencySlot,
  type RedisLike,
} from './rate-limit'
import {
  VOICE_MAX_CONCURRENT_GLOBAL,
  VOICE_MAX_CONCURRENT_PER_OWNER,
  VOICE_RATE_LIMIT_MAX_REQUESTS,
} from '@/lib/voice/config'

/** Mock en memoria mínimo de las operaciones de ioredis que usamos. */
const createMemoryRedis = (): RedisLike => {
  const counters = new Map<string, number>()
  const zsets = new Map<string, Map<string, number>>()
  const getZ = (k: string) => {
    let z = zsets.get(k)
    if (!z) {
      z = new Map()
      zsets.set(k, z)
    }
    return z
  }
  return {
    async incr(key) {
      const next = (counters.get(key) ?? 0) + 1
      counters.set(key, next)
      return next
    },
    async expire() {
      return 1
    },
    async zadd(key, score, member) {
      getZ(key).set(member, score)
      return 1
    },
    async zremrangebyscore(key, min, max) {
      const z = getZ(key)
      const lo = Number(min)
      const hi = Number(max)
      let removed = 0
      for (const [m, s] of z) {
        if (s >= lo && s <= hi) {
          z.delete(m)
          removed++
        }
      }
      return removed
    },
    async zcard(key) {
      return getZ(key).size
    },
    async zrem(key, member) {
      return getZ(key).delete(member) ? 1 : 0
    },
    async expireat() {
      return 1
    },
  }
}

/** Cliente que lanza en cualquier operación (Redis caído). */
const createThrowingRedis = (): RedisLike => {
  const boom = () => {
    throw new Error('redis down')
  }
  return {
    incr: boom,
    expire: boom,
    zadd: boom,
    zremrangebyscore: boom,
    zcard: boom,
    zrem: boom,
    expireat: boom,
  } as unknown as RedisLike
}

describe('checkVoiceRateLimit', () => {
  it('permite peticiones por debajo del límite', async () => {
    const redis = createMemoryRedis()
    for (let i = 0; i < VOICE_RATE_LIMIT_MAX_REQUESTS; i++) {
      const r = await checkVoiceRateLimit('owner-1', redis)
      expect(r.blocked).toBe(false)
    }
  })

  it('bloquea al superar el límite', async () => {
    const redis = createMemoryRedis()
    for (let i = 0; i < VOICE_RATE_LIMIT_MAX_REQUESTS; i++) {
      await checkVoiceRateLimit('owner-1', redis)
    }
    const r = await checkVoiceRateLimit('owner-1', redis)
    expect(r).toEqual({ blocked: true, reason: 'rate_limited' })
  })

  it('es FAIL-CLOSED cuando Redis lanza (bloquea con unavailable)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const redis = createThrowingRedis()
    const r = await checkVoiceRateLimit('owner-1', redis)
    expect(r).toEqual({ blocked: true, reason: 'unavailable' })
  })
})

describe('acquireConcurrencySlot', () => {
  it('adquiere un slot cuando hay disponibilidad', async () => {
    const redis = createMemoryRedis()
    const r = await acquireConcurrencySlot('owner-1', 'sess-1', 300, redis)
    expect(r.acquired).toBe(true)
  })

  it('rechaza cuando el owner ya alcanzó su límite concurrente', async () => {
    const redis = createMemoryRedis()
    // Llenar el límite por owner.
    for (let i = 0; i < VOICE_MAX_CONCURRENT_PER_OWNER; i++) {
      const ok = await acquireConcurrencySlot('owner-1', `sess-${i}`, 300, redis)
      expect(ok.acquired).toBe(true)
    }
    const blocked = await acquireConcurrencySlot('owner-1', 'sess-extra', 300, redis)
    expect(blocked).toEqual({ acquired: false, reason: 'owner_limit' })
  })

  it('libera el slot y permite volver a adquirir', async () => {
    const redis = createMemoryRedis()
    await acquireConcurrencySlot('owner-1', 'sess-1', 300, redis)
    await releaseConcurrencySlot('owner-1', 'sess-1', redis)
    const again = await acquireConcurrencySlot('owner-1', 'sess-2', 300, redis)
    expect(again.acquired).toBe(true)
  })

  it('rechaza al superar el límite global', async () => {
    const redis = createMemoryRedis()
    // Cada owner puede 1; usamos owners distintos para llegar al global.
    for (let i = 0; i < VOICE_MAX_CONCURRENT_GLOBAL; i++) {
      const ok = await acquireConcurrencySlot(`owner-${i}`, `sess-${i}`, 300, redis)
      expect(ok.acquired).toBe(true)
    }
    const blocked = await acquireConcurrencySlot('owner-new', 'sess-x', 300, redis)
    expect(blocked).toEqual({ acquired: false, reason: 'global_limit' })
  })

  it('es FAIL-CLOSED cuando Redis lanza (no adquiere, unavailable)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const redis = createThrowingRedis()
    const r = await acquireConcurrencySlot('owner-1', 'sess-1', 300, redis)
    expect(r).toEqual({ acquired: false, reason: 'unavailable' })
  })
})
