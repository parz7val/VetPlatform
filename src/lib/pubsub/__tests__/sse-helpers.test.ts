import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { buildSsePayload, validateSseOwner, fetchOwnerPendingEvents } from '@/lib/pubsub/sseHelpers'
import { redis } from '@/lib/redis'

describe('TDD — SSE Helpers', () => {
  beforeEach(() => vi.restoreAllMocks())
  afterEach(() => vi.restoreAllMocks())

  it('[RED 1] debe formatear el payload SSE con el prefijo data: y doble salto de línea correcto', () => {
    const event = { type: 'appointment_confirmed', petName: 'Rex' }
    const payload = buildSsePayload(event)
    expect(payload).toBe(`data: ${JSON.stringify(event)}\n\n`)
  })

  it('[RED 2] debe formatear el payload SSE con un objeto anidado complejo', () => {
    const event = {
      type: 'appointment_confirmed',
      appointmentId: 'appt-xyz',
      isVirtual: true,
      meta: { vetName: 'Dr. García' },
    }
    const payload = buildSsePayload(event)
    expect(payload).toMatch(/^data: /)
    expect(payload).toMatch(/\n\n$/)
    const body = JSON.parse(payload.replace(/^data: /, '').trimEnd())
    expect(body.meta.vetName).toBe('Dr. García')
  })

  it('[RED 3] debe rechazar un ownerId vacío', () => {
    expect(validateSseOwner('')).toBe(false)
  })

  it('[RED 4] debe rechazar null o undefined como ownerId', () => {
    expect(validateSseOwner(null as unknown as string)).toBe(false)
    expect(validateSseOwner(undefined as unknown as string)).toBe(false)
  })

  it('[RED 5] debe rechazar un ownerId con solo espacios en blanco', () => {
    expect(validateSseOwner('   ')).toBe(false)
  })

  it('[RED 6] debe aceptar un ownerId válido', () => {
    expect(validateSseOwner('owner-abc')).toBe(true)
    expect(validateSseOwner('profile_123')).toBe(true)
  })

  it('[RED 7] debe devolver un arreglo vacío si fetchOwnerPendingEvents recibe ownerId inválido', async () => {
    const events = await fetchOwnerPendingEvents('')
    expect(events).toEqual([])
  })

  it('[RED 8] debe desapilar y parsear eventos desde Redis en fetchOwnerPendingEvents', async () => {
    vi.spyOn(redis, 'lpop').mockResolvedValue(JSON.stringify({ type: 'appointment_confirmed', petName: 'Mango' }))
    const events = await fetchOwnerPendingEvents('owner-123')
    expect(events).toEqual([{ type: 'appointment_confirmed', petName: 'Mango' }])
  })
})

