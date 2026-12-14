import { redis, getRedisClient } from '@/lib/redis'

const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')

export function generateDirectoryCacheKey(
  lat: number | null,
  lng: number | null,
  radius: number | null,
  search: string
): string {
  const roundedLat = lat !== null ? lat.toFixed(2) : 'null'
  const roundedLng = lng !== null ? lng.toFixed(2) : 'null'
  const rad = radius !== null ? Math.round(radius) : 300
  const q = search ? normalize(search) : 'all'

  return `geo:vets:${roundedLat}:${roundedLng}:${rad}:${q}`
}

export async function getCachedVetDirectory<T>(key: string): Promise<T | null> {
  const client = getRedisClient()
  if (!client) return null

  try {
    const raw = await redis.get(key)
    if (!raw) return null
    return JSON.parse(raw) as T
  } catch (err) {
    console.error('[vetDirectoryCache.get] Error:', err)
    return null
  }
}

export async function setCachedVetDirectory<T>(
  key: string,
  data: T,
  ttlSeconds = 60
): Promise<void> {
  const client = getRedisClient()
  if (!client) return

  try {
    await redis.setex(key, ttlSeconds, JSON.stringify(data))
  } catch (err) {
    console.error('[vetDirectoryCache.set] Error:', err)
  }
}
