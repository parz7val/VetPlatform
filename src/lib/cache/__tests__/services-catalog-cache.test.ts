import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { redis, getRedisClient, resetRedisClient } from '@/lib/redis'
import type { MedicalService } from '@/services/vet/services.utils'

const originalEnv = process.env

const mockServices: MedicalService[] = [
  {
    id: 'srv-1',
    vet_id: 'vet-123',
    name: 'Consulta General',
    description: 'Examen clínico completo',
    price: 30,
    duration_minutes: 30,
    is_active: true,
    clinical_category: 'consulta',
    modality: 'presencial',
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'srv-2',
    vet_id: 'vet-123',
    name: 'Cirugía Mayor',
    description: 'Intervención quirúrgica',
    price: 150,
    duration_minutes: 90,
    is_active: false,
    clinical_category: 'cirugia',
    modality: 'presencial',
    created_at: '2026-01-02T00:00:00Z',
  },
]

describe('TDD — Services Catalog Cache (Área D - Robustness Suite)', () => {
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

  it('[RED 1] getCachedVetServices debe retornar datos desde Redis en Hit de caché (sin tocar DB)', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    

    const getSpy = vi.spyOn(redis, 'get').mockResolvedValue(JSON.stringify(mockServices))

    const { getCachedVetServices } = await import('@/lib/cache/servicesCatalogCache')
    const services = await getCachedVetServices('vet-123')

    expect(getSpy).toHaveBeenCalledOnce()
    expect(getSpy).toHaveBeenCalledWith('catalog:services:vet-123')
    expect(services).toHaveLength(2)
    expect(services[0].id).toBe('srv-1')
  })

  it('[RED 2] getCachedVetServices debe llamar al fallback DB en Cache Miss y guardar en Redis', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    

    vi.spyOn(redis, 'get').mockResolvedValue(null)
    const setexSpy = vi.spyOn(redis, 'setex').mockResolvedValue('OK')

    const dbFetcher = vi.fn().mockResolvedValue(mockServices)

    const { getCachedVetServices } = await import('@/lib/cache/servicesCatalogCache')
    const services = await getCachedVetServices('vet-123', dbFetcher)

    expect(dbFetcher).toHaveBeenCalledOnce()
    expect(setexSpy).toHaveBeenCalledOnce()
    expect(setexSpy).toHaveBeenCalledWith(
      'catalog:services:vet-123',
      3600,
      expect.any(String)
    )
    expect(services).toHaveLength(2)
  })

  it('[RED 3] invalidateVetServicesCache debe eliminar la clave de caché del veterinario', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    

    const delSpy = vi.spyOn(redis, 'del').mockResolvedValue(1)

    const { invalidateVetServicesCache } = await import('@/lib/cache/servicesCatalogCache')
    await invalidateVetServicesCache('vet-123')

    expect(delSpy).toHaveBeenCalledOnce()
    expect(delSpy).toHaveBeenCalledWith('catalog:services:vet-123')
  })

  it('[RED 4] getActiveCachedVetServices debe filtrar solo servicios activos para la vista de tutores', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    

    vi.spyOn(redis, 'get').mockResolvedValue(JSON.stringify(mockServices))

    const { getActiveCachedVetServices } = await import('@/lib/cache/servicesCatalogCache')
    const activeServices = await getActiveCachedVetServices('vet-123')

    expect(activeServices).toHaveLength(1)
    expect(activeServices[0].id).toBe('srv-1')
    expect(activeServices[0].is_active).toBe(true)
  })

  it('[RED 5] Fail-Open: debe llamar a la BD y no lanzar error si Redis no está configurado', async () => {
    delete process.env.REDIS_URL
    

    vi.restoreAllMocks()
    expect(getRedisClient()).toBeNull()

    const dbFetcher = vi.fn().mockResolvedValue(mockServices)

    const { getCachedVetServices } = await import('@/lib/cache/servicesCatalogCache')
    const services = await getCachedVetServices('vet-123', dbFetcher)

    expect(dbFetcher).toHaveBeenCalledOnce()
    expect(services).toEqual(mockServices)
  })

  it('[RED 6] Fail-Open: invalidateVetServicesCache no debe fallar si Redis lanza una excepción', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    

    vi.spyOn(redis, 'del').mockRejectedValue(new Error('ECONNRESET'))

    const { invalidateVetServicesCache } = await import('@/lib/cache/servicesCatalogCache')
    await expect(invalidateVetServicesCache('vet-123')).resolves.not.toThrow()
  })

  it('[RED 7] Resiliencia de Corrupción: si Redis contiene un JSON corrupto, debe hacer fallback a BD de forma segura', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    

    vi.spyOn(redis, 'get').mockResolvedValue('{ json_corrupto_sin_cerrar: ')
    vi.spyOn(redis, 'setex').mockResolvedValue('OK')
    const dbFetcher = vi.fn().mockResolvedValue(mockServices)

    const { getCachedVetServices } = await import('@/lib/cache/servicesCatalogCache')
    const services = await getCachedVetServices('vet-123', dbFetcher)

    expect(dbFetcher).toHaveBeenCalledOnce()
    expect(services).toHaveLength(2)
  })

  it('[RED 8] Filtrado Seguro de Nulos: getActiveCachedVetServices debe ignorar elementos nulos o malformados', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    

    const malformedList = [null, undefined, mockServices[0], { is_active: false }]
    vi.spyOn(redis, 'get').mockResolvedValue(JSON.stringify(malformedList))

    const { getActiveCachedVetServices } = await import('@/lib/cache/servicesCatalogCache')
    const activeServices = await getActiveCachedVetServices('vet-123')

    expect(activeServices).toHaveLength(1)
    expect(activeServices[0].id).toBe('srv-1')
  })

  it('[RED 9] Cacheo de Arreglos Vacíos: debe guardar [] en Redis para veterinarios sin servicios', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    

    vi.spyOn(redis, 'get').mockResolvedValue(null)
    const setexSpy = vi.spyOn(redis, 'setex').mockResolvedValue('OK')
    const dbFetcher = vi.fn().mockResolvedValue([])

    const { getCachedVetServices } = await import('@/lib/cache/servicesCatalogCache')
    const services = await getCachedVetServices('vet-empty', dbFetcher)

    expect(services).toEqual([])
    expect(setexSpy).toHaveBeenCalledOnce()
    expect(setexSpy).toHaveBeenCalledWith('catalog:services:vet-empty', 3600, '[]')
  })
})
