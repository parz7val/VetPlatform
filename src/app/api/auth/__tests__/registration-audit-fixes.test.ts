import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import * as redisModule from '@/lib/redis'
import * as supabaseAdminModule from '@/lib/supabase/admin'
import * as emailModule from '@/lib/email'

describe('Registration Audit Fixes & Regressions', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    process.env.OTP_SECRET = 'test-secret-key-1234567890'
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('Invitations PIN & Rate Limiting', () => {
    it('accept-invite devuelve 429 cuando el rate limit es excedido', async () => {
      vi.spyOn(redisModule, 'checkRateLimit').mockResolvedValue({
        blocked: true,
        remaining: 0,
      })

      const { POST } = await import('@/app/api/auth/accept-invite/route')
      const req = new NextRequest('http://localhost:3000/api/auth/accept-invite', {
        method: 'POST',
        body: JSON.stringify({
          token: 'test-token',
          full_name: 'Test User',
          password: 'Password123!',
          gender: 'female',
          pin: '123456',
        }),
        headers: {
          'Content-Type': 'application/json',
          'x-forwarded-for': '198.51.100.1',
        },
      })

      const res = await POST(req)
      expect(res.status).toBe(429)
      const json = await res.json()
      expect(json.error).toMatch(/demasiad/i)
    })

    it('link-invite devuelve 429 cuando el rate limit es excedido', async () => {
      vi.spyOn(redisModule, 'checkRateLimit').mockResolvedValue({
        blocked: true,
        remaining: 0,
      })

      const { POST } = await import('@/app/api/auth/link-invite/route')
      const req = new NextRequest('http://localhost:3000/api/auth/link-invite', {
        method: 'POST',
        body: JSON.stringify({
          token: 'test-token',
          pin: '123456',
        }),
        headers: {
          'Content-Type': 'application/json',
          'x-forwarded-for': '198.51.100.1',
        },
      })

      const res = await POST(req)
      expect(res.status).toBe(429)
      const json = await res.json()
      expect(json.error).toMatch(/demasiad/i)
    })

    it('validate-invite exige y valida PIN de forma segura', async () => {
      const mockAdmin = {
        rpc: vi.fn().mockResolvedValue({ data: false, error: null }),
        from: vi.fn().mockImplementation((table: string) => {
          if (table === 'invitations') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  is: vi.fn().mockReturnValue({
                    gt: vi.fn().mockReturnValue({
                      single: vi.fn().mockResolvedValue({
                        data: {
                          id: 'inv-123',
                          email: 'client@example.com',
                          role: 'pet_owner',
                          pin_code: '654321',
                          expires_at: new Date(Date.now() + 100000).toISOString(),
                          used_at: null,
                        },
                        error: null,
                      }),
                    }),
                  }),
                }),
              }),
            }
          }
          if (table === 'profiles') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
                }),
              }),
            }
          }
          return {}
        }),
      }

      vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockAdmin as any)

      const { GET } = await import('@/app/api/auth/validate-invite/route')

      // 1. Sin PIN cuando es requerido -> 401
      const reqNoPin = new NextRequest('http://localhost:3000/api/auth/validate-invite?token=valid-tok')
      const resNoPin = await GET(reqNoPin)
      expect(resNoPin.status).toBe(401)
      const jsonNoPin = await resNoPin.json()
      expect(jsonNoPin.requiresPin).toBe(true)

      // 2. Con PIN incorrecto -> 401
      const reqWrongPin = new NextRequest('http://localhost:3000/api/auth/validate-invite?token=valid-tok&pin=000000')
      const resWrongPin = await GET(reqWrongPin)
      expect(resWrongPin.status).toBe(401)
      const jsonWrongPin = await resWrongPin.json()
      expect(jsonWrongPin.error).toBe('Código incorrecto')

      // 3. Con PIN correcto -> 200
      const reqCorrectPin = new NextRequest('http://localhost:3000/api/auth/validate-invite?token=valid-tok&pin=654321')
      const resCorrectPin = await GET(reqCorrectPin)
      expect(resCorrectPin.status).toBe(200)
      const jsonCorrect = await resCorrectPin.json()
      expect(jsonCorrect.invitation).toBeDefined()
      expect(jsonCorrect.invitation.pin_code).toBeUndefined() // Jamás expone el PIN
    })
  })

  describe('checkRateLimit Dual IP + Account Shield', () => {
    it('evalúa escudo de cuenta y escudo de IP cuando se especifican ambos', async () => {
      let evalCount = 0
      vi.spyOn(redisModule.redis, 'eval').mockImplementation(async () => {
        evalCount++
        return 1 // Both primary and IP within limits
      })
      vi.spyOn(redisModule, 'getRedisClient').mockReturnValue({} as any)

      const result = await redisModule.checkRateLimit({
        ip: '198.51.100.5',
        email: 'user@example.com',
        maxAttempts: 5,
        windowSeconds: 300,
      })

      expect(result.blocked).toBe(false)
      expect(evalCount).toBe(2) // Once for email, once for IP
    })

    it('bloquea cuando el escudo agregado de IP supera el umbral máximo', async () => {
      let callIndex = 0
      vi.spyOn(redisModule.redis, 'eval').mockImplementation(async () => {
        callIndex++
        if (callIndex === 1) return 2 // Email is fine (count 2 <= 5)
        return 20 // IP has exceeded threshold (20 > 15)
      })
      vi.spyOn(redisModule, 'getRedisClient').mockReturnValue({} as any)

      const result = await redisModule.checkRateLimit({
        ip: '198.51.100.5',
        email: 'attacker_target_15@example.com',
        maxAttempts: 5,
        windowSeconds: 300,
      })

      expect(result.blocked).toBe(true)
      expect(result.remaining).toBe(0)
    })
  })

  describe('Unverified Account Rescue & OTP Resend', () => {
    it('resend-otp permite reenviar código vía email fallback cuando la cookie expiró', async () => {
      vi.spyOn(redisModule, 'checkRateLimit').mockResolvedValue({ blocked: false, remaining: 3 })
      vi.spyOn(emailModule, 'sendOtpEmail').mockResolvedValue({ error: null } as any)

      const mockAdmin = {
        rpc: vi.fn().mockImplementation((fn: string) => {
          if (fn === 'check_user_email_verified') return Promise.resolve({ data: false, error: null })
          return Promise.resolve({ data: null, error: null })
        }),
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { user_id: 'user-unverified-123', full_name: 'María García' },
                error: null,
              }),
            }),
          }),
        }),
      }

      vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockAdmin as any)

      const { POST } = await import('@/app/api/auth/resend-otp/route')
      const req = new NextRequest('http://localhost:3000/api/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ email: 'maria@example.com' }),
        headers: { 'Content-Type': 'application/json' },
      })

      const res = await POST(req)
      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json.success).toBe(true)
      expect(json.attempt_id).toBeDefined()
    })

    it('resend-otp rechaza reenvío si la cuenta ya se encuentra verificada', async () => {
      vi.spyOn(redisModule, 'checkRateLimit').mockResolvedValue({ blocked: false, remaining: 3 })

      const mockAdmin = {
        rpc: vi.fn().mockImplementation((fn: string) => {
          if (fn === 'check_user_email_verified') return Promise.resolve({ data: true, error: null }) // YA VERIFICADA
          return Promise.resolve({ data: null, error: null })
        }),
      }

      vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockAdmin as any)

      const { POST } = await import('@/app/api/auth/resend-otp/route')
      const req = new NextRequest('http://localhost:3000/api/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ email: 'verified@example.com' }),
        headers: { 'Content-Type': 'application/json' },
      })

      const res = await POST(req)
      expect(res.status).toBe(400)
      const json = await res.json()
      expect(json.error).toMatch(/ya está verificada/i)
    })
  })

  describe('Register Route Limbo Rescue', () => {
    it('retorna 409 already_registered si el usuario existe y su email ya está verificado', async () => {
      vi.spyOn(redisModule, 'checkRateLimit').mockResolvedValue({ blocked: false, remaining: 5 })

      const mockAdmin = {
        from: vi.fn().mockImplementation((table: string) => {
          if (table === 'invitations') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  is: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
                  }),
                }),
              }),
            }
          }
          return {}
        }),
        auth: {
          admin: {
            createUser: vi.fn().mockResolvedValue({
              data: null,
              error: { message: 'User already registered' },
            }),
          },
        },
        rpc: vi.fn().mockImplementation((fn: string) => {
          if (fn === 'check_user_email_verified') {
            return Promise.resolve({ data: true, error: null }) // Ya verificado
          }
          return Promise.resolve({ data: null, error: null })
        }),
      }

      vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockAdmin as any)

      const { POST } = await import('@/app/api/auth/register/route')
      const req = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: 'verified@example.com',
          password: 'Password123!',
          full_name: 'Juan Perez',
          gender: 'male',
        }),
        headers: { 'Content-Type': 'application/json' },
      })

      const res = await POST(req)
      expect(res.status).toBe(409)
      const json = await res.json()
      expect(json.error).toBe('already_registered')
    })

    it('rescata la cuenta si el usuario existe pero no completó la verificación (limbo)', async () => {
      vi.spyOn(redisModule, 'checkRateLimit').mockResolvedValue({ blocked: false, remaining: 5 })
      vi.spyOn(emailModule, 'sendOtpEmail').mockResolvedValue({ error: null } as any)

      const mockUpdateUserById = vi.fn().mockResolvedValue({ data: {}, error: null })
      const mockProfileUpdate = vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null }),
      })

      const mockAdmin = {
        from: vi.fn().mockImplementation((table: string) => {
          if (table === 'invitations') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  is: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
                  }),
                }),
              }),
            }
          }
          if (table === 'profiles') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { user_id: 'rescued-user-uuid-456' },
                    error: null,
                  }),
                }),
              }),
              update: mockProfileUpdate,
            }
          }
          return {}
        }),
        auth: {
          admin: {
            createUser: vi.fn().mockResolvedValue({
              data: null,
              error: { message: 'A user with this email address has already been registered' },
            }),
            updateUserById: mockUpdateUserById,
          },
        },
        rpc: vi.fn().mockImplementation((fn: string) => {
          if (fn === 'check_user_email_verified') {
            return Promise.resolve({ data: false, error: null }) // Sin verificar
          }
          return Promise.resolve({ data: null, error: null })
        }),
      }

      vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockAdmin as any)

      const { POST } = await import('@/app/api/auth/register/route')
      const req = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: 'unverified@example.com',
          password: 'NewPassword123!',
          full_name: 'Maria Rescatada',
          gender: 'female',
        }),
        headers: { 'Content-Type': 'application/json' },
      })

      const res = await POST(req)
      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json.success).toBe(true)
      expect(json.attempt_id).toBeDefined()
      expect(json.email_sent).toBe(true)

      // Verifica que se llamó updateUserById para actualizar contraseña y metadatos
      expect(mockUpdateUserById).toHaveBeenCalledWith(
        'rescued-user-uuid-456',
        expect.objectContaining({
          password: 'NewPassword123!',
        })
      )

      // Verifica que la cookie pf_otp fue emitida
      expect(res.cookies.get('pf_otp')).toBeDefined()
    })

    it('register-vet rescata al veterinario no verificado y previene ya registrados', async () => {
      vi.spyOn(redisModule, 'checkRateLimit').mockResolvedValue({ blocked: false, remaining: 5 })
      vi.spyOn(emailModule, 'sendOtpEmail').mockResolvedValue({ error: null } as any)

      const mockUpdateUserById = vi.fn().mockResolvedValue({ data: {}, error: null })
      const mockProfileUpdate = vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null }),
      })

      const setupAdminMock = (isVerified: boolean, existingUserId: string | null) => ({
        from: vi.fn().mockImplementation((table: string) => {
          if (table === 'invitations') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  is: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
                  }),
                }),
              }),
            }
          }
          if (table === 'profiles') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: existingUserId ? { user_id: existingUserId } : null,
                    error: null,
                  }),
                }),
              }),
              update: mockProfileUpdate,
            }
          }
          return {}
        }),
        auth: {
          admin: {
            createUser: vi.fn().mockResolvedValue({
              data: null,
              error: { message: 'User already registered' },
            }),
            updateUserById: mockUpdateUserById,
          },
        },
        rpc: vi.fn().mockImplementation((fn: string) => {
          if (fn === 'check_user_email_verified') {
            return Promise.resolve({ data: isVerified, error: null })
          }
          return Promise.resolve({ data: null, error: null })
        }),
      })

      // Caso A: Ya verificado -> 409
      vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(setupAdminMock(true, 'vet-verified-id') as any)

      const { POST } = await import('@/app/api/auth/register-vet/route')
      const reqVerified = new NextRequest('http://localhost:3000/api/auth/register-vet', {
        method: 'POST',
        body: JSON.stringify({
          email: 'vet@example.com',
          password: 'Password123!',
          full_name: 'Dra. Gomez',
          phone: '+584121234567',
        }),
        headers: { 'Content-Type': 'application/json' },
      })

      const resVerified = await POST(reqVerified)
      expect(resVerified.status).toBe(409)
      const jsonVerified = await resVerified.json()
      expect(jsonVerified.error).toBe('already_registered')

      // Caso B: Limbo no verificado -> Rescate 200
      vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(setupAdminMock(false, 'vet-rescued-uuid-789') as any)

      const reqUnverified = new NextRequest('http://localhost:3000/api/auth/register-vet', {
        method: 'POST',
        body: JSON.stringify({
          email: 'vet_unverified@example.com',
          password: 'NewPassword123!',
          full_name: 'Dra. Gomez',
          phone: '+584121234567',
        }),
        headers: { 'Content-Type': 'application/json' },
      })

      const resUnverified = await POST(reqUnverified)
      expect(resUnverified.status).toBe(200)
      const jsonUnverified = await resUnverified.json()
      expect(jsonUnverified.success).toBe(true)
      expect(jsonUnverified.attempt_id).toBeDefined()
      expect(mockUpdateUserById).toHaveBeenCalledWith(
        'vet-rescued-uuid-789',
        expect.objectContaining({
          app_metadata: { role: 'veterinarian' },
        })
      )
    })
  })

  describe('Privilege Escalation Prevention (ensureProfile)', () => {
    it('ignora intentos de autoproclamarse superadmin o veterinario en user_metadata', async () => {
      const mockUpsert = vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: { role: 'pet_owner' }, error: null }),
        }),
      })

      const mockAdmin = {
        from: vi.fn().mockImplementation((table: string) => {
          if (table === 'profiles') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }), // No previo
                }),
              }),
              upsert: mockUpsert,
            }
          }
          if (table === 'invitations') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  not: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }), // Sin invitacion previa
                  }),
                }),
              }),
            }
          }
          return {}
        }),
      }

      vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockAdmin as any)

      const { ensureProfile } = await import('@/lib/ensure-profile')

      // Intento malicioso: user_metadata declara role 'superadmin'
      const maliciousUser = {
        id: 'user-hacker-1',
        email: 'hacker@example.com',
        user_metadata: { role: 'superadmin', full_name: 'Evil Hacker' },
        app_metadata: {},
      } as any

      await ensureProfile(maliciousUser)

      // Debe degradar a pet_owner de forma segura
      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: 'user-hacker-1',
          role: 'pet_owner',
        }),
        expect.anything()
      )
    })

    it('acepta roles privilegiados si provienen de app_metadata verificado del servidor', async () => {
      const mockUpsert = vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: { role: 'veterinarian' }, error: null }),
        }),
      })

      const mockAdmin = {
        from: vi.fn().mockImplementation((table: string) => {
          if (table === 'profiles') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
                }),
              }),
              upsert: mockUpsert,
            }
          }
          return {}
        }),
      }

      vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockAdmin as any)

      const { ensureProfile } = await import('@/lib/ensure-profile')

      const legitimateVet = {
        id: 'user-vet-2',
        email: 'vet@clinic.com',
        user_metadata: { full_name: 'Dr. Real' },
        app_metadata: { role: 'veterinarian' },
      } as any

      await ensureProfile(legitimateVet)

      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: 'user-vet-2',
          role: 'veterinarian',
        }),
        expect.anything()
      )
    })
  })
})
