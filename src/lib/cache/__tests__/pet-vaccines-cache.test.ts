import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { redis, getRedisClient, resetRedisClient } from '@/lib/redis'
import type { VaccineRows, VaccineAlerts } from '@/types'

const originalEnv = process.env

const mockRows: VaccineRows = {
  obligatory: [
    { name: 'Rabia', status: 'active', appliedDate: '2026-08-01', nextDate: '2027-08-01', daysRemaining: 360, source: 'vet' },
  ],
  recommended: [],
}

const mockAlerts: VaccineAlerts = {
  overdue: [],
  upcoming: [],
  pending: [],
}

describe('TDD — Pet Vaccines Redis Cache (pet:vaccines:{petId})', () => {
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

  it('[RED 1] getCachedPetVaccines debe responder desde Redis en Hit de caché', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    

    const cachedPayload = JSON.stringify({ rows: mockRows, alerts: mockAlerts })
    const getSpy = vi.spyOn(redis, 'get').mockResolvedValue(cachedPayload)

    const { getCachedPetVaccines } = await import('@/lib/cache/petVaccinesCache')
    const res = await getCachedPetVaccines('pet-123', 'dog', async () => ({ rows: mockRows, alerts: mockAlerts }))

    expect(getSpy).toHaveBeenCalledOnce()
    expect(getSpy).toHaveBeenCalledWith('pet:vaccines:pet-123')
    expect(res.rows.obligatory[0].name).toBe('Rabia')
  })

  it('[RED 2] getCachedPetVaccines debe consultar fallback y escribir en Redis en Cache Miss (TTL 24h)', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    

    vi.spyOn(redis, 'get').mockResolvedValue(null)
    const setexSpy = vi.spyOn(redis, 'setex').mockResolvedValue('OK')

    const fallback = vi.fn().mockResolvedValue({ rows: mockRows, alerts: mockAlerts })

    const { getCachedPetVaccines } = await import('@/lib/cache/petVaccinesCache')
    const res = await getCachedPetVaccines('pet-123', 'dog', fallback)

    expect(fallback).toHaveBeenCalledOnce()
    expect(setexSpy).toHaveBeenCalledWith('pet:vaccines:pet-123', 86400, expect.any(String))
    expect(res.rows.obligatory[0].name).toBe('Rabia')
  })

  it('[RED 3] invalidatePetVaccinesCache debe eliminar la clave pet:vaccines:{petId} en Redis', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    

    const delSpy = vi.spyOn(redis, 'del').mockResolvedValue(1)

    const { invalidatePetVaccinesCache } = await import('@/lib/cache/petVaccinesCache')
    await invalidatePetVaccinesCache('pet-123')

    expect(delSpy).toHaveBeenCalledOnce()
    expect(delSpy).toHaveBeenCalledWith('pet:vaccines:pet-123')
  })

  it('[RED 4] Fail-Open: debe llamar al fallback si Redis no está configurado', async () => {
    delete process.env.REDIS_URL
    

    vi.restoreAllMocks()
    expect(getRedisClient()).toBeNull()

    const fallback = vi.fn().mockResolvedValue({ rows: mockRows, alerts: mockAlerts })

    const { getCachedPetVaccines } = await import('@/lib/cache/petVaccinesCache')
    const res = await getCachedPetVaccines('pet-123', 'dog', fallback)

    expect(fallback).toHaveBeenCalledOnce()
    expect(res.rows.obligatory[0].name).toBe('Rabia')
  })
})
