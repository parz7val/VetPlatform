import { redis, getRedisClient } from '@/lib/redis'

export type AiEndpointType = 'vet-chat' | 'draft' | 'agent-chat'

export interface AiRateLimitResult {
  limited: boolean
  reason?: 'limit_exceeded' | 'redis_unavailable'
  limit?: number
  remaining?: number
  retryAfter?: number
}

const AI_LIMITS: Record<AiEndpointType, number> = {
  'vet-chat': 15,    // 15 req / min
  'draft': 5,        // 5 req / min (operación más costosa de IA)
  'agent-chat': 10,  // 10 req / min (superadmin)
}

const WINDOW_SECONDS = 60

/**
 * Evalúa el límite de velocidad con el algoritmo de **Sliding Window** (Ventana Rodante) en Redis.
 *
 * Utiliza conjuntos ordenados (`ZADD`, `ZREMRANGEBYSCORE`, `ZCARD`) para contar con precisión
 * milimétrica las peticiones efectuadas en la ventana rodante de los últimos 60 segundos.
 *
 * **Políticas de Seguridad:**
 * - **Fail-Closed:** Si Redis no está disponible, bloquea la petición (devuelve `limited: true, reason: 'redis_unavailable'`)
 *   para prevenir abusos de facturación LLM masivos.
 * - **Aislamiento por usuario:** Clave aislada por `profileId` para evitar interferencias cruzadas.
 */
export async function checkAiRateLimit(
  endpointType: AiEndpointType,
  profileId: string
): Promise<AiRateLimitResult> {
  const client = getRedisClient()
  if (!client) {
    return {
      limited: true,
      reason: 'redis_unavailable',
    }
  }

  const limit = AI_LIMITS[endpointType] ?? 10
  const key = `rate:ai:${endpointType}:${profileId}`
  const now = Date.now()
  const windowStart = now - WINDOW_SECONDS * 1000
  const member = `${now}-${Math.random().toString(36).substring(2, 7)}`

  try {
    await redis.zadd(key, { score: now, member })
    await redis.zremrangebyscore(key, 0, windowStart)
    const count = await redis.zcard(key)
    await redis.expire(key, WINDOW_SECONDS)

    if (count > limit) {
      return {
        limited: true,
        reason: 'limit_exceeded',
        limit,
        remaining: 0,
        retryAfter: WINDOW_SECONDS,
      }
    }

    return {
      limited: false,
      limit,
      remaining: Math.max(0, limit - count),
    }
  } catch (err) {
    console.error('[aiRateLimiter] Error al verificar rate limit:', err)
    return {
      limited: true,
      reason: 'redis_unavailable',
    }
  }
}
