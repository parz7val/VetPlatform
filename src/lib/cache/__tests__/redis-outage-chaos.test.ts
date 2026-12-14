import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import { redis, getRedisClient, resetRedisClient, checkRateLimit } from '@/lib/redis'
import { checkAiRateLimit } from '@/lib/cache/aiRateLimiter'
import { getCachedVetDirectory, setCachedVetDirectory } from '@/lib/cache/vetDirectoryCache'
import { acquireAppointmentLock, releaseAppointmentLock } from '@/lib/cache/appointmentLock'
import * as supabaseAdminModule from '@/lib/supabase/admin'

const originalEnv = process.env

describe('Chaos & Resilience Testing — Caídas y Fallos de Redis', () => {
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

  describe('Escenario 1: Redis no configurado o Variable de Entorno eliminada (Cold Drop)', () => {
    beforeEach(() => {
      delete process.env.REDIS_URL
      delete process.env.UPSTASH_REDIS_REST_URL
      delete process.env.UPSTASH_REDIS_REST_TOKEN
      resetRedisClient()
    })

    it('[Fail-Open] checkRateLimit permite el paso de autenticación y checkout si Redis no existe', async () => {
      expect(getRedisClient()).toBeNull()
      const res = await checkRateLimit({
        ip: '192.168.1.1',
        email: 'user@example.com',
        maxRequests: 5,
        windowSeconds: 60,
      })
      expect(res.blocked).toBe(false)
    })

    it('[Fail-Closed] checkAiRateLimit bloquea llamadas de IA para proteger finanzas si Redis no existe', async () => {
      expect(getRedisClient()).toBeNull()
      const res = await checkAiRateLimit('vet-chat', 'profile-123')
      expect(res.limited).toBe(true)
      expect(res.reason).toBe('redis_unavailable')
    })

    it('[Fail-Open] getCachedVetDirectory devuelve null para que la app consulte PostgreSQL sin romperse', async () => {
      expect(getRedisClient()).toBeNull()
      const cached = await getCachedVetDirectory('geo:vets:40.42:-3.70:50:all')
      expect(cached).toBeNull()
    })

    it('[Fail-Closed] acquireAppointmentLock rechaza el candado para evitar colisión de turnos sin Redis', async () => {
      expect(getRedisClient()).toBeNull()
      const lock = await acquireAppointmentLock('vet-1', '2026-09-01', '10:00', 'owner-1')
      expect(lock.acquired).toBe(false)
      expect(lock.reason).toBe('redis_unavailable')
    })
  })

  describe('Escenario 2: Caída de Red / Timeout (ECONNREFUSED / ETIMEDOUT)', () => {
    beforeEach(() => {
      process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    })

    it('[Fail-Open] checkRateLimit captura ECONNREFUSED y permite el acceso del usuario', async () => {
      vi.spyOn(redis, 'incr').mockRejectedValue(new Error('connect ECONNREFUSED 127.0.0.1:6379'))
      
      const res = await checkRateLimit({
        ip: '192.168.1.1',
        email: 'user@example.com',
      })
      expect(res.blocked).toBe(false)
    })

    it('[Fail-Open] setCachedVetDirectory no crashea la API si Redis pierde conexión durante la escritura', async () => {
      vi.spyOn(redis, 'setex').mockRejectedValue(new Error('Connection timeout ETIMEDOUT'))
      
      // Debe completarse sin lanzar excepción (unhandled rejection)
      await expect(setCachedVetDirectory('key', { test: true }, 60)).resolves.not.toThrow()
    })

    it('[Fail-Safe] releaseAppointmentLock devuelve false si Redis tiene error de socket', async () => {
      vi.spyOn(redis, 'get').mockRejectedValue(new Error('Socket closed unexpectedly'))
      
      const released = await releaseAppointmentLock('vet-1', '2026-09-01', '10:00', 'owner-1')
      expect(released).toBe(false)
    })
  })

  describe('Escenario 3: Redis Out-Of-Memory (OOM Error)', () => {
    beforeEach(() => {
      process.env.REDIS_URL = 'redis://127.0.0.1:6379'
    })

    it('[Fail-Open] checkRateLimit maneja error OOM de Redis sin interrumpir el flujo', async () => {
      vi.spyOn(redis, 'incr').mockRejectedValue(new Error("OOM command not allowed when used memory > 'maxmemory'"))
      
      const res = await checkRateLimit({
        ip: '192.168.1.1',
        email: 'checkout:profile-1',
      })
      expect(res.blocked).toBe(false)
    })
  })

  describe('Escenario 4: Simulación End-to-End en Rutas de API bajo Caída de Redis', () => {
    it('Endpoint forgot-password no falla (200 OK) cuando Redis está caído por ECONNREFUSED', async () => {
      delete process.env.REDIS_URL
      process.env.OTP_SECRET = 'a'.repeat(32)
      resetRedisClient()

      const emailModule = await import('@/lib/email')
      vi.spyOn(emailModule, 'sendPasswordResetOtpEmail').mockResolvedValue({ success: true } as any)

      vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue({
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: { user_id: 'auth-user-123', email: 'test@example.com', full_name: 'Test' },
              }),
            }),
          }),
        }),
        auth: {
          admin: {
            getUserById: vi.fn().mockResolvedValue({
              data: { user: { id: 'auth-user-123', email: 'test@example.com' } },
            }),
          },
        },
      } as any)

      const { POST } = await import('@/app/api/auth/forgot-password/route')
      const req = new NextRequest('http://localhost:3000/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: 'test@example.com' }),
        headers: { 'Content-Type': 'application/json' },
      })

      const res = await POST(req)
      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json.success).toBe(true)
    })
  })
})
