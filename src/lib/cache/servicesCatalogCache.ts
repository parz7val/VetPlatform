import { redis, getRedisClient } from '@/lib/redis'
import type { MedicalService } from '@/services/vet/services.utils'

const CATALOG_TTL_SECONDS = 3600

function getCatalogKey(vetId: string): string {
  return `catalog:services:${vetId}`
}

/**
 * Obtiene el catálogo completo de servicios clínicos de un veterinario desde Redis.
 *
 * Si ocurre un miss de caché y se provee `fallbackFetcher`, ejecuta la consulta a PostgreSQL
 * y almacena el resultado en Redis con un TTL de 1 hora (`3600s`).
 *
 * **Fail-Open:** Si Redis no está disponible o falla, consulta directamente a PostgreSQL
 * sin interrumpir la ejecución ni lanzar excepciones.
 */
export async function getCachedVetServices(
  vetId: string,
  fallbackFetcher?: () => Promise<MedicalService[]>
): Promise<MedicalService[]> {
  const client = getRedisClient()

  if (client) {
    try {
      const cached = await redis.get<string | MedicalService[]>(getCatalogKey(vetId))
      if (cached) {
        const parsed = typeof cached === 'string' ? JSON.parse(cached) : cached
        if (Array.isArray(parsed)) {
          return parsed as MedicalService[]
        }
      }
    } catch (err) {
      console.warn('[servicesCatalogCache] Fail-open on read error:', err)
    }
  }

  // Cache Miss o Fail-Open -> Consultar BD de respaldo
  if (!fallbackFetcher) return []

  const services = await fallbackFetcher()

  if (client && Array.isArray(services)) {
    try {
      await redis.setex(getCatalogKey(vetId), CATALOG_TTL_SECONDS, JSON.stringify(services))
    } catch (err) {
      console.warn('[servicesCatalogCache] Fail-open on write error:', err)
    }
  }

  return services
}

/**
 * Obtiene solo los servicios activos de un veterinario (para vistas de tutores y agendamiento).
 * Utiliza el caché completo y filtra en memoria (`is_active = true`) a alta velocidad.
 */
export async function getActiveCachedVetServices(
  vetId: string,
  fallbackFetcher?: () => Promise<MedicalService[]>
): Promise<MedicalService[]> {
  const allServices = await getCachedVetServices(vetId, fallbackFetcher)
  return allServices.filter(s => s && s.is_active !== false)
}

/**
 * Invalida síncronamente el catálogo en caché de un veterinario al realizar cualquier mutación
 * (crear, editar, conmutar estado, eliminar o autocategorizar).
 *
 * **Fail-Open:** Si Redis no está disponible, no bloquea la mutación en base de datos.
 */
export async function invalidateVetServicesCache(vetId: string): Promise<void> {
  const client = getRedisClient()
  if (!client) return
  try {
    await redis.del(getCatalogKey(vetId))
  } catch (err) {
    console.warn('[servicesCatalogCache] Fail-open on invalidation error:', err)
  }
}
