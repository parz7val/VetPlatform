import { redis, getRedisClient } from '@/lib/redis'

// Máximo 5 peticiones de ring por cita y rol dentro de una ventana de 30 segundos
const MAX_RING_ATTEMPTS = 5
const WINDOW_SECONDS = 30

/**
 * Evalúa si una llamada al endpoint /call (acción: ring) supera el límite de tasa permitido.
 * Devuelve true si la petición debe ser bloqueada (HTTP 429).
 * Si Redis no está disponible o falla, devuelve false (fails open) para no interrumpir el servicio.
 */
export async function isCallRateLimited(appointmentId: string, profileId: string): Promise<boolean> {
  const client = getRedisClient()
  if (!client) return false
  try {
    const key = `rate:call:ring:${appointmentId}:${profileId}`
    const count = await redis.incr(key)
    if (count === 1) {
      await redis.expire(key, WINDOW_SECONDS)
    }
    return count > MAX_RING_ATTEMPTS
  } catch (err) {
    console.error('[callRateLimiter] Error al verificar rate limit:', err)
    return false
  }
}
