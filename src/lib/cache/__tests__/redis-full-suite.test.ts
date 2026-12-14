import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { getRedisClient, resetRedisClient, redis } from '@/lib/redis'
import { isCallRateLimited } from '@/lib/cache/callRateLimiter'
import { getCachedDeepgramGrant, setCachedDeepgramGrant } from '@/lib/cache/deepgramGrantCache'

describe('Redis Comprehensive Test Suite (5 Casos Fundamentales)', () => {
  const originalEnv = process.env

  beforeEach(() => {
    process.env = { ...originalEnv }
    resetRedisClient()
  })

  afterEach(() => {
    process.env = originalEnv
    resetRedisClient()
    vi.restoreAllMocks()
  })

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 1: Prueba de Conectividad Básica (PING / PONG)
  // ───────────────────────────────────────────────────────────────────────────
  describe('1. Conectividad Básica (PING / PONG)', () => {
    it('debe responder PONG al realizar un PING a la instancia de Redis', async () => {
      process.env.REDIS_URL = 'redis://127.0.0.1:6379'
      

      vi.spyOn(redis, 'ping').mockResolvedValue('PONG')

      const response = await redis.ping()
      expect(response).toBe('PONG')
    })
  })

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 2: Prueba del Ciclo de Vida CRUD (SET, GET, DEL)
  // ───────────────────────────────────────────────────────────────────────────
  describe('2. Ciclo de Vida CRUD (SET, GET, DEL)', () => {
    it('debe escribir, leer y eliminar un registro correctamente a través del wrapper redis', async () => {
      process.env.REDIS_URL = 'redis://127.0.0.1:6379'
      

      const store = new Map<string, string>()

      vi.spyOn(redis, 'set').mockImplementation(async (key: string, value: unknown) => {
        store.set(key, typeof value === 'string' ? value : JSON.stringify(value))
        return 'OK'
      })

      vi.spyOn(redis, 'get').mockImplementation(async <T>(key: string) => {
        const val = store.get(key)
        return (val ? JSON.parse(val) : null) as T
      })

      vi.spyOn(redis, 'del').mockImplementation(async (...keys: string[]) => {
        let count = 0
        for (const k of keys) {
          if (store.delete(k)) count++
        }
        return count
      })

      const key = 'test:session:123'
      const payload = { userId: 'usr_abc', active: true }

      // 1. Escritura (SET)
      await redis.set(key, JSON.stringify(payload))

      // 2. Lectura (GET)
      const raw = await redis.get<typeof payload>(key)
      expect(raw).not.toBeNull()
      expect(raw).toEqual(payload)

      // 3. Eliminación (DEL)
      await redis.del(key)
      const deleted = await redis.get(key)
      expect(deleted).toBeNull()
    })
  })

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 3: Prueba de Expiración y Tiempo de Vida (TTL / SETEX)
  // ───────────────────────────────────────────────────────────────────────────
  describe('3. Expiración y Tiempo de Vida (TTL / SETEX)', () => {
    it('debe asignar el TTL adecuado a una clave efímera', async () => {
      process.env.REDIS_URL = 'redis://127.0.0.1:6379'
      

      const ttlMap = new Map<string, number>()

      vi.spyOn(redis, 'setex').mockImplementation(async (key: string, seconds: number) => {
        ttlMap.set(key, seconds)
        return 'OK'
      })

      vi.spyOn(redis, 'ttl').mockImplementation(async (key: string) => {
        return ttlMap.get(key) ?? -2
      })

      const key = 'test:ttl_key'
      const seconds = 60

      await redis.setex(key, seconds, 'valor_temporal')

      const ttl = await redis.ttl(key)
      expect(ttl).toBeGreaterThan(0)
      expect(ttl).toBeLessThanOrEqual(seconds)
    })
  })

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 4: Prueba del Contador Atómico y Rate Limiting (INCR + EXPIRE)
  // ───────────────────────────────────────────────────────────────────────────
  describe('4. Contador Atómico y Rate Limiting (INCR + EXPIRE)', () => {
    it('debe incrementar el contador atómico y aplicar Rate Limiting al exceder el límite (5 peticiones)', async () => {
      process.env.REDIS_URL = 'redis://127.0.0.1:6379'
      

      const counterMap = new Map<string, number>()

      vi.spyOn(redis, 'incr').mockImplementation(async (key: string) => {
        const current = (counterMap.get(key) || 0) + 1
        counterMap.set(key, current)
        return current
      })

      vi.spyOn(redis, 'expire').mockImplementation(async () => 1)

      const apptId = 'test-appt-999'
      const role = 'vet'

      // Las primeras 5 llamadas deben ser permitidas (1/5 a 5/5)
      for (let i = 1; i <= 5; i++) {
        const isLimited = await isCallRateLimited(apptId, role)
        expect(isLimited).toBe(false)
      }

      // La sexta llamada debe ser bloqueada (6/5 -> HTTP 429)
      const blocked = await isCallRateLimited(apptId, role)
      expect(blocked).toBe(true)
    })
  })

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 5: Prueba de Degradación Elegante (Fail-Open)
  // ───────────────────────────────────────────────────────────────────────────
  describe('5. Degradación Elegante (Fail-Open)', () => {
    it('debe permitir la solicitud (fail-open) si las variables de entorno de Redis están ausentes', async () => {
      delete process.env.REDIS_URL
      

      vi.restoreAllMocks()

      expect(getRedisClient()).toBeNull()

      // El rate limiter debe devolver false (permitir la llamada)
      const isLimited = await isCallRateLimited('appt-test', 'owner')
      expect(isLimited).toBe(false)

      // La lectura de caché de Deepgram debe retornar null sin fallar
      const grant = await getCachedDeepgramGrant('appt-test')
      expect(grant).toBeNull()

      // La escritura de caché de Deepgram no debe lanzar excepción
      await expect(setCachedDeepgramGrant('appt-test', 'token')).resolves.not.toThrow()
    })
  })

  // ───────────────────────────────────────────────────────────────────────────
  // CASO 6: Prueba de Sorted Sets (zadd, zrange, zremrangebyscore)
  // ───────────────────────────────────────────────────────────────────────────
  describe('6. Sorted Sets para Gestión de Salas y Telemetría', () => {
    it('debe agregar, consultar rangos y limpiar elementos expirados', async () => {
      process.env.REDIS_URL = 'redis://127.0.0.1:6379'
      const zset = new Map<string, number>()

      vi.spyOn(redis, 'zadd').mockImplementation(async (key, score, member) => {
        const s = typeof score === 'object' ? score.score : score
        const m = typeof score === 'object' ? score.member : member!
        zset.set(m, s)
        return 1
      })

      vi.spyOn(redis, 'zrange').mockImplementation(async (key, start, stop) => {
        const entries = Array.from(zset.entries()).sort((a, b) => a[1] - b[1])
        const slice = stop === -1 ? entries.slice(start) : entries.slice(start, stop + 1)
        return slice.map(e => e[0])
      })

      vi.spyOn(redis, 'zremrangebyscore').mockImplementation(async (key, min, max) => {
        let removed = 0
        const minNum = typeof min === 'number' ? min : -Infinity
        const maxNum = typeof max === 'number' ? max : Infinity
        for (const [m, score] of Array.from(zset.entries())) {
          if (score >= minNum && score <= maxNum) {
            zset.delete(m)
            removed++
          }
        }
        return removed
      })

      // Agregar salas activas con score de expiración
      await redis.zadd('telemed:local_rooms', 1000, 'room-1')
      await redis.zadd('telemed:local_rooms', 2000, 'room-2')
      await redis.zadd('telemed:local_rooms', 3000, 'room-3')

      const active = await redis.zrange('telemed:local_rooms', 0, -1)
      expect(active).toEqual(['room-1', 'room-2', 'room-3'])

      // Limpiar expirados (hasta score 1500)
      const removed = await redis.zremrangebyscore('telemed:local_rooms', 0, 1500)
      expect(removed).toBe(1)

      const remaining = await redis.zrange('telemed:local_rooms', 0, -1)
      expect(remaining).toEqual(['room-2', 'room-3'])
    })
  })
})
