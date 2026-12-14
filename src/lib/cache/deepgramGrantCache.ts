import { getRedisClient } from '@/lib/redis'
import { DEEPGRAM_TOKEN_TTL_SECONDS, DEEPGRAM_GRANT_CACHE_MIN_REMAINING_SECONDS } from '@/lib/stt/deepgram-config'

const PREFIX = 'deepgram:grant'

/**
 * Obtiene un token de Deepgram en caché si existe y le resta al menos
 * DEEPGRAM_GRANT_CACHE_MIN_REMAINING_SECONDS de vida.
 */
export async function getCachedDeepgramGrant(appointmentId: string): Promise<string | null> {
  const redis = getRedisClient()
  if (!redis) return null
  try {
    const key = `${PREFIX}:${appointmentId}`
    const [token, ttl] = await Promise.all([redis.get(key) as Promise<string | null>, redis.ttl(key)])
    if (token && typeof ttl === 'number' && ttl > DEEPGRAM_GRANT_CACHE_MIN_REMAINING_SECONDS) {
      return token
    }
    return null
  } catch (err) {
    console.error('[deepgramGrantCache] Error al leer del caché:', err)
    return null
  }
}

/**
 * Guarda un token de Deepgram en caché con TTL ajustado según el margen de seguridad.
 */
export async function setCachedDeepgramGrant(appointmentId: string, token: string): Promise<void> {
  const redis = getRedisClient()
  if (!redis) return
  try {
    const effectiveTtl = DEEPGRAM_TOKEN_TTL_SECONDS - DEEPGRAM_GRANT_CACHE_MIN_REMAINING_SECONDS
    if (effectiveTtl > 0) {
      await redis.setex(`${PREFIX}:${appointmentId}`, effectiveTtl, token)
    }
  } catch (err) {
    console.error('[deepgramGrantCache] Error al guardar en caché:', err)
  }
}
