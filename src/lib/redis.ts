/**
 * Cliente Redis local usando ioredis.
 *
 * Conexión mediante REDIS_URL (tcp nativo) al contenedor vetplatform-redis de Docker.
 * Si REDIS_URL no está definida, getRedisClient() retorna null (fail-open).
 * En producción Docker, REDIS_URL siempre estará definida vía docker-compose.
 *
 * Todas las operaciones aplican fail-open: si Redis no está disponible,
 * devuelven null/0/false sin lanzar excepción al caller.
 */

import IORedis from 'ioredis'

let _redis: IORedis | null = null
let _connectionFailed = false
let _lastFailureTime = 0
const RECONNECT_COOLDOWN_MS = 10000

function isOfflineError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const anyErr = err as { name?: string; message?: string; code?: string }
  return (
    anyErr.name === 'MaxRetriesPerRequestError' ||
    anyErr.code === 'ECONNREFUSED' ||
    anyErr.code === 'ENOTFOUND' ||
    Boolean(anyErr.message?.includes("Stream isn't writeable")) ||
    Boolean(anyErr.message?.includes('enableOfflineQueue')) ||
    Boolean(anyErr.message?.includes('Connection is closed'))
  )
}

/**
 * Retorna la instancia singleton de ioredis.
 * Si Redis no está configurado o la conexión falla, retorna null (fail-open)
 * y reintenta la conexión de forma segura tras un cooldown de 10 segundos (Circuit Breaker).
 */
export function getRedisClient(): IORedis | null {
  if (typeof process === 'undefined') return null
  if (!process.env.REDIS_URL) return null
  if (_redis) {
    if (_connectionFailed) {
      if (Date.now() - _lastFailureTime < RECONNECT_COOLDOWN_MS) {
        return null
      }
      try { _redis.disconnect() } catch {}
      _redis = null
    } else {
      return _redis
    }
  }

  try {

    const url = process.env.REDIS_URL
    _redis = new IORedis(url, {
      maxRetriesPerRequest: 1,
      connectTimeout: 2000,
      enableOfflineQueue: false,
      lazyConnect: false,
      retryStrategy: (times) => {
        _connectionFailed = true
        _lastFailureTime = Date.now()
        if (times > 2) return null // No retry loop when offline
        return 1000
      }
    })

    _redis.on('error', (err: Error) => {
      if (!_connectionFailed) {
        console.warn('[redis] Conexión no disponible (fail-open activo):', err.message)
      }
      _connectionFailed = true
      _lastFailureTime = Date.now()
    })

    _redis.on('ready', () => {
      _connectionFailed = false
    })

    return _redis
  } catch (err) {
    console.warn('[redis] Error al inicializar cliente:', err)
    _connectionFailed = true
    _lastFailureTime = Date.now()
    return null
  }
}

/**
 * Resetea el singleton de Redis para permitir aislamiento entre tests.
 * Solo debe usarse en entornos de prueba (vitest/jest).
 */
export function resetRedisClient(): void {
  if (_redis) {
    try { _redis.disconnect() } catch { /* ignore */ }
  }
  _redis = null
  _connectionFailed = false
}

/**
 * Objeto wrapper `redis` con la misma interfaz pública que el cliente anterior de Upstash.
 * Todas las operaciones son fail-open: si Redis no está disponible, retornan valores neutros.
 */
export const redis = {
  async ping(): Promise<string> {
    const client = getRedisClient()
    if (!client) return 'PONG'
    try {
      return (await client.ping()) ?? 'PONG'
    } catch {
      return 'PONG'
    }
  },

  async get<T = string>(key: string): Promise<T | null> {
    const client = getRedisClient()
    if (!client) return null
    try {
      const raw = await client.get(key)
      if (raw === null || raw === undefined) return null
      try {
        return JSON.parse(raw) as T
      } catch {
        return raw as unknown as T
      }
    } catch {
      return null
    }
  },

  async set(
    key: string,
    value: unknown,
    ...args: (string | number | { ex?: number; nx?: boolean })[]
  ): Promise<'OK' | null> {
    const client = getRedisClient()
    if (!client) return null
    try {
      const serialized = typeof value === 'string' ? value : JSON.stringify(value)
      if (args.length === 2 && args[0] === 'EX' && typeof args[1] === 'number') {
        return await client.setex(key, args[1], serialized)
      }
      return await (client as any).set(key, serialized, ...args)
    } catch {
      return null
    }
  },

  async setex(key: string, seconds: number, value: unknown): Promise<'OK' | null> {
    const client = getRedisClient()
    if (!client) return null
    try {
      const serialized = typeof value === 'string' ? value : JSON.stringify(value)
      return await client.setex(key, seconds, serialized)
    } catch {
      return null
    }
  },

  async del(...keys: string[]): Promise<number> {
    const client = getRedisClient()
    if (!client) return 0
    try {
      return await client.del(...keys)
    } catch {
      return 0
    }
  },

  async incr(key: string): Promise<number> {
    const client = getRedisClient()
    if (!client) return 0
    try {
      return await client.incr(key)
    } catch {
      return 0
    }
  },

  async expire(key: string, seconds: number): Promise<number> {
    const client = getRedisClient()
    if (!client) return 0
    try {
      return await client.expire(key, seconds)
    } catch {
      return 0
    }
  },

  async ttl(key: string): Promise<number> {
    const client = getRedisClient()
    if (!client) return -2
    try {
      return await client.ttl(key)
    } catch {
      return -2
    }
  },

  /**
   * Publica un mensaje en un canal Redis Pub/Sub.
   * Utilizado por el bus de eventos para distribuir notificaciones sin escribir en PostgreSQL.
   * Fail-open: si Redis no está disponible, devuelve 0 sin lanzar excepción.
   */
  async publish(channel: string, message: string): Promise<number> {
    const client = getRedisClient()
    if (!client) return 0
    try {
      return await client.publish(channel, message)
    } catch (err) {
      if (!isOfflineError(err)) {
        console.error('[redis.publish] Error publicando evento:', err)
      }
      return 0
    }
  },

  async rpush(key: string, ...elements: unknown[]): Promise<number> {
    const client = getRedisClient()
    if (!client) return 0
    try {
      const strings = elements.map(e => typeof e === 'string' ? e : JSON.stringify(e))
      return await client.rpush(key, ...strings)
    } catch (err) {
      if (!isOfflineError(err)) {
        console.error('[redis.rpush] Error:', err)
      }
      return 0
    }
  },

  async lpop<T = string>(key: string, count?: number): Promise<T | T[] | null> {
    const client = getRedisClient()
    if (!client) return null
    try {
      if (typeof count === 'number' && count > 1) {
        const results = await client.lpop(key, count)
        if (!results) return null
        const arr = Array.isArray(results) ? results : [results]
        return arr.map(r => {
          try { return JSON.parse(r) as T } catch { return r as unknown as T }
        }) as T[]
      }
      const raw = await client.lpop(key)
      if (raw === null || raw === undefined) return null
      try { return JSON.parse(raw) as T } catch { return raw as unknown as T }
    } catch (err: any) {
      if (!isOfflineError(err)) {
        console.error('[redis.lpop] Error:', err)
      }
      return null
    }
  },

  async zadd(
    key: string,
    scoreOrOpts: number | { score: number; member: string },
    member?: string
  ): Promise<number> {
    const client = getRedisClient()
    if (!client) return 0
    try {
      if (typeof scoreOrOpts === 'object' && scoreOrOpts !== null) {
        return (await client.zadd(key, scoreOrOpts.score, scoreOrOpts.member)) ?? 0
      }
      return (await client.zadd(key, scoreOrOpts, member!)) ?? 0
    } catch (err) {
      if (!isOfflineError(err)) {
        console.error('[redis.zadd] Error:', err)
      }
      return 0
    }
  },

  async expireat(key: string, timestamp: number): Promise<number> {
    const client = getRedisClient()
    if (!client) return 0
    try {
      return (await client.expireat(key, timestamp)) ?? 0
    } catch (err) {
      if (!isOfflineError(err)) {
        console.error('[redis.expireat] Error:', err)
      }
      return 0
    }
  },

  async zremrangebyscore(key: string, min: number | string, max: number | string): Promise<number> {
    const client = getRedisClient()
    if (!client) return 0
    try {
      return (await client.zremrangebyscore(key, min, max)) ?? 0
    } catch (err) {
      if (!isOfflineError(err)) {
        console.error('[redis.zremrangebyscore] Error:', err)
      }
      return 0
    }
  },

  async zcard(key: string): Promise<number> {
    const client = getRedisClient()
    if (!client) return 0
    try {
      return (await client.zcard(key)) ?? 0
    } catch (err) {
      if (!isOfflineError(err)) {
        console.error('[redis.zcard] Error:', err)
      }
      return 0
    }
  },

  async zrem(key: string, ...members: string[]): Promise<number> {
    const client = getRedisClient()
    if (!client) return 0
    try {
      return (await client.zrem(key, ...members)) ?? 0
    } catch (err) {
      if (!isOfflineError(err)) {
        console.error('[redis.zrem] Error:', err)
      }
      return 0
    }
  },

  async zrange(key: string, start: number, stop: number): Promise<string[]> {
    const client = getRedisClient()
    if (!client) return []
    try {
      return (await client.zrange(key, start, stop)) ?? []
    } catch (err) {
      if (!isOfflineError(err)) {
        console.error('[redis.zrange] Error:', err)
      }
      return []
    }
  },

  /**
   * Ejecuta un script Lua de forma atómica en la instancia de Redis.
   * Fail-open: si Redis no está disponible o el script falla, devuelve null.
   */
  async eval<T = unknown>(script: string, numKeys: number, ...args: (string | number)[]): Promise<T | null> {
    const client = getRedisClient()
    if (!client) return null
    try {
      return (await (client as any).eval(script, numKeys, ...args)) as T
    } catch (err) {
      if (!isOfflineError(err)) {
        console.error('[redis.eval] Error ejecutando script Lua:', err)
      }
      return null
    }
  },
}

export interface RateLimitOptions {
  ip?: string
  email?: string
  maxAttempts?: number
  maxRequests?: number
  windowSeconds?: number
}

export interface RateLimitResult {
  blocked: boolean
  remaining?: number
}

export const RATE_LIMIT_LUA_SCRIPT = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
return current
`

async function incrementRateCounter(key: string, windowSeconds: number): Promise<number> {
  const countRes = await redis.eval<number>(RATE_LIMIT_LUA_SCRIPT, 1, key, windowSeconds)
  if (typeof countRes === 'number') {
    return countRes
  }
  // Si Redis no está disponible, fail-open inmediato devolviendo 1 para permitir la solicitud
  if (!getRedisClient()) {
    return 1
  }
  // Fallback si eval no está disponible o está mocked en tests unitarios
  const count = await redis.incr(key)
  if (count === 1) {
    await redis.expire(key, windowSeconds)
  }
  return count || 1
}

/**
 * Escudo Perimetral de Rate Limiting para autenticación (fail-open y atómico).
 * Ejecuta INCR y EXPIRE de forma atómica vía Lua script. Si Redis no está disponible,
 * permite siempre el intento (blocked: false).
 * Si se especifican IP y Email simultáneamente, aplica doble verificación perimetral:
 * límite estricto por cuenta y límite agregado por IP (anti-botnet / anti-spam).
 */
export async function checkRateLimit(opts: RateLimitOptions): Promise<RateLimitResult> {
  const client = getRedisClient()
  if (!client && process.env.NODE_ENV !== 'test') return { blocked: false }
  try {
    const maxAttempts = opts.maxRequests ?? opts.maxAttempts ?? 5
    const windowSeconds = opts.windowSeconds ?? 300

    if (opts.ip && opts.email && opts.email !== opts.ip) {
      // 1. Escudo de cuenta/identificador
      const primaryCount = await incrementRateCounter(`rate:auth:${opts.email}`, windowSeconds)
      if (primaryCount > maxAttempts) {
        return { blocked: true, remaining: 0 }
      }

      // 2. Escudo agregado por IP (mitiga rotación masiva de correos desde la misma IP)
      const maxIpAttempts = Math.max(maxAttempts * 3, 15)
      const ipCount = await incrementRateCounter(`rate:auth:ip:${opts.ip}`, windowSeconds)
      if (ipCount > maxIpAttempts) {
        return { blocked: true, remaining: 0 }
      }

      return {
        blocked: false,
        remaining: Math.max(0, maxAttempts - primaryCount),
      }
    }

    const identifier = opts.email ?? opts.ip ?? 'global'
    const key = `rate:auth:${identifier}`
    const count = await incrementRateCounter(key, windowSeconds)

    const blocked = count > maxAttempts
    return {
      blocked,
      remaining: Math.max(0, maxAttempts - count),
    }
  } catch (err) {
    console.error('[checkRateLimit] Error:', err)
    return { blocked: false }
  }
}
