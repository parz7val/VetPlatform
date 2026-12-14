import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { redis, getRedisClient, resetRedisClient } from '@/lib/redis'
import { publishAppointmentConfirmed } from '@/lib/pubsub/appointmentPublisher'

const originalEnv = process.env

describe('TDD — appointmentPublisher', () => {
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

  it('[RED 1] debe publicar el evento en el canal correcto del owner con el payload completo', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    

    const publishSpy = vi.spyOn(redis, 'publish').mockResolvedValue(1)
    vi.spyOn(redis, 'rpush').mockResolvedValue(1)
    vi.spyOn(redis, 'expire').mockResolvedValue(1)

    await publishAppointmentConfirmed({
      ownerId: 'owner-abc',
      appointmentId: 'appt-xyz',
      petName: 'Mango',
      vetName: 'Dr. García',
      appointmentDate: '2026-09-01',
      appointmentTime: '10:00',
      isVirtual: false,
    })

    expect(publishSpy).toHaveBeenCalledOnce()
    expect(publishSpy).toHaveBeenCalledWith(
      'pf:appointments:owner-abc',
      expect.stringContaining('"type":"appointment_confirmed"')
    )
  })

  it('[RED 2] el payload publicado debe incluir todos los campos del evento', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    

    let capturedMessage = ''
    vi.spyOn(redis, 'publish').mockImplementation(async (_ch, msg) => {
      capturedMessage = msg
      return 1
    })
    vi.spyOn(redis, 'rpush').mockResolvedValue(1)
    vi.spyOn(redis, 'expire').mockResolvedValue(1)

    await publishAppointmentConfirmed({
      ownerId: 'owner-abc',
      appointmentId: 'appt-xyz',
      petName: 'Mango',
      vetName: 'Dr. García',
      appointmentDate: '2026-09-01',
      appointmentTime: '10:00',
      isVirtual: true,
      conversationId: 'conv-123',
    })

    const parsed = JSON.parse(capturedMessage)
    expect(parsed.type).toBe('appointment_confirmed')
    expect(parsed.appointmentId).toBe('appt-xyz')
    expect(parsed.petName).toBe('Mango')
    expect(parsed.vetName).toBe('Dr. García')
    expect(parsed.isVirtual).toBe(true)
    expect(parsed.conversationId).toBe('conv-123')
  })


  it('[RED 3] debe fallar de forma elegante (fail-open) si Redis lanza un error en publish', async () => {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    

    vi.spyOn(redis, 'publish').mockRejectedValue(new Error('ECONNREFUSED'))

    await expect(publishAppointmentConfirmed({
      ownerId: 'owner-abc',
      appointmentId: 'appt-xyz',
      petName: 'Luna',
      vetName: 'Dr. Martínez',
      appointmentDate: '2026-09-02',
      appointmentTime: '14:00',
      isVirtual: true,
    })).resolves.not.toThrow()
  })

  it('[RED 4] debe fallar de forma elegante si Redis no está configurado (sin env vars)', async () => {
    delete process.env.REDIS_URL
    

    vi.restoreAllMocks()
    expect(getRedisClient()).toBeNull()

    await expect(publishAppointmentConfirmed({
      ownerId: 'owner-abc',
      appointmentId: 'appt-xyz',
      petName: 'Thor',
      vetName: 'Dr. López',
      appointmentDate: '2026-09-03',
      appointmentTime: '09:00',
      isVirtual: false,
    })).resolves.not.toThrow()
  })
})
