import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { redis, resetRedisClient } from '@/lib/redis'

const originalEnv = process.env

describe('TDD — Vet Directory Geo-Cache (Módulo 5)', () => {
  beforeEach(() => {
    process.env = { ...originalEnv }
    resetRedisClient()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    process.env = originalEnv
    resetRedisClient()
    vi.restoreAllMocks()
  })

  it('[RED 1] generateDirectoryCacheKey redondea coordenadas a 2 decimales para maximizar hits', async () => {
    const { generateDirectoryCacheKey } = await import('@/lib/cache/vetDirectoryCache')
    const key1 = generateDirectoryCacheKey(40.416775, -3.703790, 50, 'Cirugía')
    const key2 = generateDirectoryCacheKey(40.416812, -3.703711, 50, 'cirugía ')
    expect(key1).toBe('geo:vets:40.42:-3.70:50:cirugia')
    expect(key1).toBe(key2)
  })

  it('[RED 2] getCachedVetDirectory devuelve null ante cache miss', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    vi.spyOn(redis, 'get').mockResolvedValue(null)

    const { getCachedVetDirectory } = await import('@/lib/cache/vetDirectoryCache')
    const cached = await getCachedVetDirectory('geo:vets:40.42:-3.70:50:all')
    expect(cached).toBeNull()
  })

  it('[RED 3] setCachedVetDirectory almacena los datos en Redis con TTL de 60s', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    const setexSpy = vi.spyOn(redis, 'setex').mockResolvedValue('OK')

    const { setCachedVetDirectory } = await import('@/lib/cache/vetDirectoryCache')
    const sampleData = { data: [{ id: 'vet-1', full_name: 'Dr. Test' }], services: [] }
    await setCachedVetDirectory('geo:vets:40.42:-3.70:50:all', sampleData, 60)

    expect(setexSpy).toHaveBeenCalledWith(
      'geo:vets:40.42:-3.70:50:all',
      60,
      JSON.stringify(sampleData)
    )
  })

  it('[RED 4] getCachedVetDirectory devuelve el objeto deserializado ante cache hit', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    const sampleData = { data: [{ id: 'vet-1', full_name: 'Dr. Test' }], services: [] }
    vi.spyOn(redis, 'get').mockResolvedValue(JSON.stringify(sampleData))

    const { getCachedVetDirectory } = await import('@/lib/cache/vetDirectoryCache')
    const cached = await getCachedVetDirectory('geo:vets:40.42:-3.70:50:all')
    expect(cached).toEqual(sampleData)
  })
})
