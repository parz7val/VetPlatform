import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { redis, resetRedisClient } from '@/lib/redis'

const originalEnv = process.env

describe('TDD — Appointment Distributed Lock (Módulo 6)', () => {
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

  it('[RED 1] acquireAppointmentLock adquiere el lock atómico en Redis con NX y EX', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    const setSpy = vi.spyOn(redis, 'set').mockResolvedValue('OK')

    const { acquireAppointmentLock } = await import('@/lib/cache/appointmentLock')
    const result = await acquireAppointmentLock('vet-1', '2026-09-01', '10:00', 'owner-1', 30)

    expect(result.acquired).toBe(true)
    expect(setSpy).toHaveBeenCalledWith(
      'lock:appointment:vet-1:2026-09-01:10:00',
      'owner-1',
      'EX',
      30,
      'NX'
    )
  })

  it('[RED 2] acquireAppointmentLock devuelve acquired: false cuando el slot ya está bloqueado', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    vi.spyOn(redis, 'set').mockResolvedValue(null)

    const { acquireAppointmentLock } = await import('@/lib/cache/appointmentLock')
    const result = await acquireAppointmentLock('vet-1', '2026-09-01', '10:00', 'owner-2', 30)

    expect(result.acquired).toBe(false)
    expect(result.reason).toBe('locked')
  })

  it('[RED 3] releaseAppointmentLock solo libera el candado si el ownerId coincide de forma atómica', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    const evalSpy = vi.spyOn(redis, 'eval').mockImplementation(async (_script, _numKeys, _key, ownerId) => {
      return ownerId === 'owner-1' ? 1 : 0
    })

    const { releaseAppointmentLock, RELEASE_LOCK_LUA_SCRIPT } = await import('@/lib/cache/appointmentLock')
    
    // Intento de liberación con owner diferente (debe fallar)
    const releasedWrong = await releaseAppointmentLock('vet-1', '2026-09-01', '10:00', 'owner-2')
    expect(releasedWrong).toBe(false)
    expect(evalSpy).toHaveBeenCalledWith(
      RELEASE_LOCK_LUA_SCRIPT,
      1,
      'lock:appointment:vet-1:2026-09-01:10:00',
      'owner-2'
    )

    // Intento de liberación con el owner correcto (debe tener éxito)
    const releasedRight = await releaseAppointmentLock('vet-1', '2026-09-01', '10:00', 'owner-1')
    expect(releasedRight).toBe(true)
    expect(evalSpy).toHaveBeenCalledWith(
      RELEASE_LOCK_LUA_SCRIPT,
      1,
      'lock:appointment:vet-1:2026-09-01:10:00',
      'owner-1'
    )
  })
})
