import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { redis } from '@/lib/redis'
import { deduplicateEvent } from '@/lib/pubsub/eventDedup'

const originalEnv = process.env

describe('TDD — Event Deduplication', () => {
  beforeEach(() => {
    process.env = { ...originalEnv }
    vi.restoreAllMocks()
  })
  afterEach(() => {
    process.env = originalEnv
    vi.restoreAllMocks()
  })

  it('[RED 1] debe devolver true (evento nuevo) cuando la clave no existe en Redis', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://fake.upstash.io'
    process.env.UPSTASH_REDIS_REST_TOKEN = 'fake-token'

    vi.spyOn(redis, 'get').mockResolvedValue(null)
    vi.spyOn(redis, 'setex').mockResolvedValue('OK')

    const isNew = await deduplicateEvent('appt-xyz', 'appointment_confirmed')
    expect(isNew).toBe(true)
  })

  it('[RED 2] debe devolver false (duplicado) cuando la clave ya existe en Redis', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://fake.upstash.io'
    process.env.UPSTASH_REDIS_REST_TOKEN = 'fake-token'

    vi.spyOn(redis, 'get').mockResolvedValue('1')

    const isDuplicate = await deduplicateEvent('appt-xyz', 'appointment_confirmed')
    expect(isDuplicate).toBe(false)
  })

  it('[RED 3] debe guardar la clave con TTL de 30 segundos al procesar un evento nuevo', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://fake.upstash.io'
    process.env.UPSTASH_REDIS_REST_TOKEN = 'fake-token'

    vi.spyOn(redis, 'get').mockResolvedValue(null)
    const setexSpy = vi.spyOn(redis, 'setex').mockResolvedValue('OK')

    await deduplicateEvent('appt-abc', 'appointment_confirmed')

    expect(setexSpy).toHaveBeenCalledWith(
      'pf:dedup:appointment_confirmed:appt-abc',
      30,
      '1'
    )
  })

  it('[RED 4] debe devolver true (fail-open) si Redis lanza un error en get', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://fake.upstash.io'
    process.env.UPSTASH_REDIS_REST_TOKEN = 'fake-token'

    vi.spyOn(redis, 'get').mockRejectedValue(new Error('ECONNREFUSED'))

    const result = await deduplicateEvent('appt-xyz', 'appointment_confirmed')
    expect(result).toBe(true) // Fail-open: si falla, asumir que es nuevo
  })

  it('[RED 5] debe devolver true (fail-open) si Redis no está configurado (sin env vars)', async () => {
    delete process.env.UPSTASH_REDIS_REST_URL
    delete process.env.UPSTASH_REDIS_REST_TOKEN

    vi.restoreAllMocks()

    const result = await deduplicateEvent('appt-xyz', 'appointment_confirmed')
    expect(result).toBe(true) // Fail-open: sin Redis, siempre procesar el evento
  })

  it('[RED 6] cada tipo de evento debe tener clave aislada del mismo appointmentId', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://fake.upstash.io'
    process.env.UPSTASH_REDIS_REST_TOKEN = 'fake-token'

    const store = new Map<string, string>()
    vi.spyOn(redis, 'get').mockImplementation(async (key) => store.get(key) ?? null)
    vi.spyOn(redis, 'setex').mockImplementation(async (key, _ttl, val) => {
      store.set(key, String(val))
      return 'OK'
    })

    // Primer evento: appointment_confirmed → nuevo
    expect(await deduplicateEvent('appt-xyz', 'appointment_confirmed')).toBe(true)
    // Misma cita pero distinto tipo: record_published → también nuevo (clave distinta)
    expect(await deduplicateEvent('appt-xyz', 'record_published')).toBe(true)
    // Mismo tipo repetido → duplicado
    expect(await deduplicateEvent('appt-xyz', 'appointment_confirmed')).toBe(false)
  })
})
