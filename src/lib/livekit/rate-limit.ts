/**
 * Rate limit y control de concurrencia para el asistente de voz.
 *
 * A diferencia del rate-limit de onboarding (fail-OPEN), aquí la política es
 * FAIL-CLOSED: si Redis está caído o lanza una excepción, denegamos el acceso.
 * Emitir tokens de LiveKit sin límite tiene coste real (minutos de agente),
 * así que ante la duda no dejamos pasar.
 *
 * Las funciones aceptan un cliente Redis inyectable para poder testear el
 * comportamiento fail-closed sin un Redis real.
 */

import { redis as defaultRedis } from '@/lib/redis'
import {
  VOICE_MAX_CONCURRENT_GLOBAL,
  VOICE_MAX_CONCURRENT_PER_OWNER,
  VOICE_RATE_LIMIT_MAX_REQUESTS,
  VOICE_RATE_LIMIT_WINDOW_SECONDS,
} from '@/lib/voice/config'

/** Subconjunto mínimo de ioredis que usamos (facilita el mock en tests). */
export interface RedisLike {
  incr(key: string): Promise<number>
  expire(key: string, seconds: number): Promise<number>
  zadd(key: string, score: number, member: string): Promise<number | string>
  zremrangebyscore(
    key: string,
    min: number | string,
    max: number | string,
  ): Promise<number>
  zcard(key: string): Promise<number>
  zrem(key: string, member: string): Promise<number>
  expireat(key: string, timestamp: number): Promise<number>
}

export type RateLimitResult =
  | { blocked: false }
  | { blocked: true; reason: 'rate_limited' | 'unavailable' }

export type ConcurrencyResult =
  | { acquired: true; sessionId: string }
  | { acquired: false; reason: 'owner_limit' | 'global_limit' | 'unavailable' }

const RATE_PREFIX = 'voice:rl'
const OWNER_ZSET = (ownerId: string) => `voice:conc:owner:${ownerId}`
const GLOBAL_ZSET = 'voice:conc:global'

/**
 * Rate limit por owner con ventana fija (INCR + EXPIRE). FAIL-CLOSED.
 */
export const checkVoiceRateLimit = async (
  ownerId: string,
  client: RedisLike = defaultRedis as unknown as RedisLike,
): Promise<RateLimitResult> => {
  const key = `${RATE_PREFIX}:${ownerId}`
  try {
    const count = await client.incr(key)
    if (count === 1) {
      await client.expire(key, VOICE_RATE_LIMIT_WINDOW_SECONDS)
    }
    if (count > VOICE_RATE_LIMIT_MAX_REQUESTS) {
      return { blocked: true, reason: 'rate_limited' }
    }
    return { blocked: false }
  } catch (err) {
    console.error('[voice/rate-limit] Redis caído → fail-closed:', err)
    return { blocked: true, reason: 'unavailable' }
  }
}

/**
 * Adquiere un "slot" de sesión concurrente para el owner y a nivel global.
 * Usa ZSETs con score = timestamp de expiración para auto-purgar sesiones
 * caducadas (por si un disconnect nunca llega). FAIL-CLOSED.
 *
 * @param ttlSeconds vida del slot (≈ TTL del token + margen).
 */
export const acquireConcurrencySlot = async (
  ownerId: string,
  sessionId: string,
  ttlSeconds: number,
  client: RedisLike = defaultRedis as unknown as RedisLike,
): Promise<ConcurrencyResult> => {
  const now = Date.now()
  const expiresAt = now + ttlSeconds * 1000
  const ownerKey = OWNER_ZSET(ownerId)

  try {
    // Purga expirados antes de contar.
    await client.zremrangebyscore(ownerKey, 0, now)
    await client.zremrangebyscore(GLOBAL_ZSET, 0, now)

    const ownerActive = await client.zcard(ownerKey)
    if (ownerActive >= VOICE_MAX_CONCURRENT_PER_OWNER) {
      return { acquired: false, reason: 'owner_limit' }
    }

    const globalActive = await client.zcard(GLOBAL_ZSET)
    if (globalActive >= VOICE_MAX_CONCURRENT_GLOBAL) {
      return { acquired: false, reason: 'global_limit' }
    }

    await client.zadd(ownerKey, expiresAt, sessionId)
    await client.zadd(GLOBAL_ZSET, expiresAt, sessionId)
    // Que las llaves no vivan para siempre si el owner no vuelve.
    await client.expireat(ownerKey, Math.ceil(expiresAt / 1000) + 60)

    return { acquired: true, sessionId }
  } catch (err) {
    console.error('[voice/concurrency] Redis caído → fail-closed:', err)
    return { acquired: false, reason: 'unavailable' }
  }
}

/**
 * Libera el slot de concurrencia. Best-effort: los errores se registran pero no
 * se propagan (el ZSET se auto-purga por score si esto falla).
 */
export const releaseConcurrencySlot = async (
  ownerId: string,
  sessionId: string,
  client: RedisLike = defaultRedis as unknown as RedisLike,
): Promise<void> => {
  try {
    await client.zrem(OWNER_ZSET(ownerId), sessionId)
    await client.zrem(GLOBAL_ZSET, sessionId)
  } catch (err) {
    console.error('[voice/concurrency] error liberando slot (ignorado):', err)
  }
}
