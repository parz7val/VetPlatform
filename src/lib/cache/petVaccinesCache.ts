/**
 * src/lib/cache/petVaccinesCache.ts
 *
 * Módulo de Caché Redis para el Área de Vacunas (`pet:vaccines:{petId}`).
 * Almacena VaccineRows y VaccineAlerts precomputadas con TTL de 24h (86400s).
 * Proporciona invalidación síncrona inmediata en mutaciones de vacunas.
 *
 * Principio: Fail-Open estricto (degradación elegante a PostgreSQL si Redis falla).
 */

import { redis } from '@/lib/redis'
import type { VaccineRows, VaccineAlerts } from '@/types'

const VACCINES_CACHE_TTL = 86400 // 24 horas en segundos

function getPetVaccinesKey(petId: string): string {
  return `pet:vaccines:${petId}`
}

export interface CachedVaccinesPayload {
  rows: VaccineRows
  alerts: VaccineAlerts
}

/**
 * Obtiene el estado computado y las alertas de vacunas de una mascota desde Redis.
 * En Cache Miss o fallo de red, invoca a `fallbackFetcher` y guarda el resultado en Redis.
 */
export async function getCachedPetVaccines(
  petId: string,
  species: string,
  fallbackFetcher: () => Promise<CachedVaccinesPayload>
): Promise<CachedVaccinesPayload> {
  if (!petId) {
    return await fallbackFetcher()
  }

  const cacheKey = getPetVaccinesKey(petId)

  try {
    const cached = await redis.get<string | CachedVaccinesPayload>(cacheKey)
    if (cached) {
      const parsed = typeof cached === 'string' ? JSON.parse(cached) : cached
      if (parsed && typeof parsed === 'object' && parsed.rows && parsed.alerts) {
        return parsed as CachedVaccinesPayload
      }
    }
  } catch (err) {
    console.warn('[petVaccinesCache] Fail-open al leer caché de vacunas:', err)
  }

  // Cache Miss o degradación elegante: calcular en DB
  const result = await fallbackFetcher()

  try {
    if (result && result.rows && result.alerts) {
      await redis.setex(cacheKey, VACCINES_CACHE_TTL, JSON.stringify(result))
    }
  } catch (err) {
    console.warn('[petVaccinesCache] Fail-open al escribir caché de vacunas:', err)
  }

  return result
}

/**
 * Invalida la clave de caché Redis de vacunas de una mascota (`pet:vaccines:{petId}`).
 * Invocado síncronamente tras publicar consultas clínicas con vacunas o cuando un tutor registra una dosis.
 */
export async function invalidatePetVaccinesCache(petId: string): Promise<void> {
  if (!petId) return
  const cacheKey = getPetVaccinesKey(petId)
  try {
    await redis.del(cacheKey)
  } catch (err) {
    console.warn('[petVaccinesCache] Fail-open al invalidar caché de vacunas:', err)
  }
}
