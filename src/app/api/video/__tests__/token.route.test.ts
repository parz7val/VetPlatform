import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { GET } from '../token/route'

// Mock Supabase
let mockUser: any = { id: 'user-123', email: 'vet@example.com' }
let mockProfile: any = { id: 'prof-123', role: 'veterinarian', full_name: 'Dr. Test' }
let mockAppt: any = {
  id: 'appt-123',
  vet_id: 'prof-123',
  owner_id: 'owner-456',
  status: 'confirmed',
  is_virtual: true,
  modality: 'videollamada',
  appointment_type: 'general',
}
let mockSettings: any = {
  provider: 'jitsi',
  jitsi_server_url: 'https://localhost:8443',
  turn_server_url: 'turn:turn.example.com:3478',
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn().mockImplementation(() => ({
    auth: {
      getUser: vi.fn().mockImplementation(() =>
        Promise.resolve({
          data: { user: mockUser },
        })
      ),
    },
  })),
}))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn().mockImplementation(() => ({
    from: vi.fn().mockImplementation((table: string) => {
      if (table === 'profiles') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockImplementation(() => Promise.resolve({ data: mockProfile })),
        }
      }
      if (table === 'appointments') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockImplementation(() => Promise.resolve({ data: mockAppt })),
        }
      }
      if (table === 'video_provider_settings') {
        return {
          select: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockImplementation(() => Promise.resolve({ data: mockSettings })),
        }
      }
      return { select: vi.fn().mockReturnThis() }
    }),
  })),
}))

vi.mock('@/lib/redis', () => ({
  redis: {
    zremrangebyscore: vi.fn().mockResolvedValue(0),
    zcard: vi.fn().mockResolvedValue(5),
    zadd: vi.fn().mockResolvedValue(1),
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue('OK'),
  },
}))

// Mock https and http request for healthcheck
vi.mock('https', () => ({
  default: {
    request: vi.fn((options, callback) => {
      if (typeof callback === 'function') {
        callback({ statusCode: 200 })
      }
      return {
        on: vi.fn(),
        destroy: vi.fn(),
        end: vi.fn(),
      }
    }),
  },
}))

vi.mock('http', () => ({
  default: {
    request: vi.fn((options, callback) => {
      if (typeof callback === 'function') {
        callback({ statusCode: 200 })
      }
      return {
        on: vi.fn(),
        destroy: vi.fn(),
        end: vi.fn(),
      }
    }),
  },
}))

describe('GET /api/video/token Smart Multi-Tier Router & Security', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = { id: 'user-123', email: 'vet@example.com' }
    mockProfile = { id: 'prof-123', role: 'veterinarian', full_name: 'Dr. Test' }
    mockAppt = {
      id: 'appt-123',
      vet_id: 'prof-123',
      owner_id: 'owner-456',
      status: 'confirmed',
      is_virtual: true,
      modality: 'videollamada',
      appointment_type: 'general',
    }
    mockSettings = {
      provider: 'jitsi',
      jitsi_server_url: 'https://localhost:8443',
      turn_server_url: 'turn:turn.example.com:3478',
    }
    delete process.env.JITSI_JAAS_APP_ID
    delete process.env.JITSI_JAAS_KEY_ID
    delete process.env.JITSI_JAAS_PRIVATE_KEY_BASE64
    delete process.env.JITSI_APP_ID
    delete process.env.JITSI_KEY_ID
    delete process.env.JITSI_APP_SECRET
    delete process.env.JITSI_PRIVATE_KEY_BASE64

    process.env.JITSI_LOCAL_SERVER_URL = 'https://localhost:8443'
    process.env.JITSI_LOCAL_APP_ID = 'vetplatform_local'
    process.env.JITSI_LOCAL_APP_SECRET = 'test_secret_12345678'
    process.env.MAX_LOCAL_JITSI_ROOMS = '80'
    process.env.FORCE_JAAS_FALLBACK = 'false'
  })

  it('validates appointmentId parameter is required', async () => {
    const req = new NextRequest('http://localhost:3000/api/video/token')
    const res = await GET(req)
    expect(res.status).toBe(400)
    const json = await res.json()
    expect(json.error).toBe('Falta el parámetro appointmentId')
  })

  it('rejects unauthenticated requests with 401', async () => {
    mockUser = null
    const req = new NextRequest('http://localhost:3000/api/video/token?appointmentId=appt-123')
    const res = await GET(req)
    expect(res.status).toBe(401)
    const json = await res.json()
    expect(json.error).toBe('No autorizado')
  })

  it('rejects unauthorized users who are not participants with 403', async () => {
    mockProfile = { id: 'stranger-999', role: 'veterinarian', full_name: 'Dr. Hacker' }
    const req = new NextRequest('http://localhost:3000/api/video/token?appointmentId=appt-123')
    const res = await GET(req)
    expect(res.status).toBe(403)
    const json = await res.json()
    expect(json.error).toBe('Sin permisos para esta cita')
  })

  it('rejects presencial (in-person) appointments with 400', async () => {
    mockAppt.is_virtual = false
    mockAppt.modality = 'presencial'
    mockAppt.appointment_type = 'general'

    const req = new NextRequest('http://localhost:3000/api/video/token?appointmentId=appt-123')
    const res = await GET(req)
    expect(res.status).toBe(400)
    const json = await res.json()
    expect(json.error).toContain('presencial')
  })

  it('rejects cancelled or expired appointments with 400', async () => {
    mockAppt.status = 'cancelled'

    const req = new NextRequest('http://localhost:3000/api/video/token?appointmentId=appt-123')
    const res = await GET(req)
    expect(res.status).toBe(400)
    const json = await res.json()
    expect(json.error).toContain('cancelada')
  })

  it('routes to Tier 1 Local Jitsi when local server is healthy and not forced to cloud', async () => {
    const req = new NextRequest('http://localhost:3000/api/video/token?appointmentId=appt-123')
    const res = await GET(req)
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.provider).toBe('jitsi')
    expect(json.tier).toBe('local')
    expect(json.serverLabel).toContain('Local')
    expect(json.jitsiServerUrl).toBe('https://localhost:8443')
    expect(json.roomName).toContain('vetplatform')
    expect(json.jwt).toBeDefined()
  })

  it('routes to Tier 2 JaaS Cloud when tier=fast is explicitly requested', async () => {
    const { generateKeyPairSync } = await import('crypto')
    const { privateKey } = (generateKeyPairSync as any)('rsa', {
      modulusLength: 2048,
      privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
    })

    process.env.JITSI_JAAS_APP_ID = 'vpaas-magic-cookie-test'
    process.env.JITSI_JAAS_KEY_ID = 'vpaas-magic-cookie-test/key1'
    process.env.JITSI_JAAS_PRIVATE_KEY_BASE64 = Buffer.from(privateKey).toString('base64')

    const req = new NextRequest('http://localhost:3000/api/video/token?appointmentId=appt-123&tier=fast')
    const res = await GET(req)
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.tier).toBe('jaas_fallback')
    expect(json.serverLabel).toContain('Servidor Rápido')
    expect(json.jitsiServerUrl).toBe('https://8x8.vc')
    expect(json.roomName).toContain('vpaas-magic-cookie-test/vetplatform-')
  })

  it('allows explicit tier=low selection even when JaaS is configured', async () => {
    const { generateKeyPairSync } = await import('crypto')
    const { privateKey } = (generateKeyPairSync as any)('rsa', {
      modulusLength: 2048,
      privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
    })

    process.env.JITSI_JAAS_APP_ID = 'vpaas-magic-cookie-test'
    process.env.JITSI_JAAS_KEY_ID = 'vpaas-magic-cookie-test/key1'
    process.env.JITSI_JAAS_PRIVATE_KEY_BASE64 = Buffer.from(privateKey).toString('base64')

    const req = new NextRequest('http://localhost:3000/api/video/token?appointmentId=appt-123&tier=low')
    const res = await GET(req)
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.tier).toBe('local')
    expect(json.serverLabel).toContain('Servidor Local')
  })

  it('fails over to JaaS Cloud when configured', async () => {
    const { generateKeyPairSync } = await import('crypto')
    const { privateKey } = (generateKeyPairSync as any)('rsa', {
      modulusLength: 2048,
      privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
    })

    process.env.JITSI_JAAS_APP_ID = 'vpaas-magic-cookie-test'
    process.env.JITSI_JAAS_KEY_ID = 'vpaas-magic-cookie-test/key1'
    process.env.JITSI_JAAS_PRIVATE_KEY_BASE64 = Buffer.from(privateKey).toString('base64')

    const req = new NextRequest('http://localhost:3000/api/video/token?appointmentId=appt-123')
    const res = await GET(req)
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.tier).toBe('jaas_fallback')
    expect(json.jitsiServerUrl).toBe('https://8x8.vc')
  })

  it('returns 503 when no video servers are available', async () => {
    delete process.env.JITSI_JAAS_APP_ID
    delete process.env.JITSI_JAAS_KEY_ID
    delete process.env.JITSI_JAAS_PRIVATE_KEY_BASE64
    delete process.env.JITSI_LOCAL_APP_SECRET
    delete process.env.JITSI_SELF_HOSTED_SECRET

    const req = new NextRequest('http://localhost:3000/api/video/token?appointmentId=appt-123')
    const res = await GET(req)
    expect(res.status).toBe(503)
    const json = await res.json()
    expect(json.error).toContain('no está disponible')
  })

  it('handles WebRTC provider configuration when provider is set to webrtc with TURN', async () => {
    mockSettings.provider = 'webrtc'
    process.env.TURN_SECRET = 'superturnsecret123'
    process.env.TURN_SERVER_URL = 'turn:turn.example.com:3478'

    const req = new NextRequest('http://localhost:3000/api/video/token?appointmentId=appt-123')
    const res = await GET(req)
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.provider).toBe('webrtc')
    expect(json.iceServers).toBeDefined()
    expect(json.iceServers.length).toBeGreaterThanOrEqual(1)
  })

  it('handles WebRTC provider with STUN servers even when TURN is not configured (no silent fallback to Jitsi)', async () => {
    mockSettings.provider = 'webrtc'
    delete process.env.TURN_SECRET
    delete process.env.TURN_SERVER_URL

    const req = new NextRequest('http://localhost:3000/api/video/token?appointmentId=appt-123')
    const res = await GET(req)
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.provider).toBe('webrtc')
    expect(json.iceServers).toBeDefined()
    expect(json.iceServers.some((s: any) => s.urls.includes('stun:stun.l.google.com'))).toBe(true)
  })

  it('defaults to WebRTC native video when video_provider_settings is empty or null', async () => {
    mockSettings = null
    delete process.env.TURN_SECRET
    delete process.env.TURN_SERVER_URL

    const req = new NextRequest('http://localhost:3000/api/video/token?appointmentId=appt-123')
    const res = await GET(req)
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.provider).toBe('webrtc')
    expect(json.iceServers).toBeDefined()
  })

  it('second participant uses the same tier agreed by the first — no split rooms', async () => {
    const { redis } = await import('@/lib/redis')

    // Simulate: vet already got a local tier token and it was cached in Redis
    vi.mocked(redis.get).mockResolvedValueOnce('local')

    const req = new NextRequest('http://localhost:3000/api/video/token?appointmentId=appt-123')
    const res = await GET(req)
    expect(res.status).toBe(200)
    const json = await res.json()

    // Tutor must land on local even if they didn't request it explicitly
    expect(json.tier).toBe('local')
    expect(json.jitsiServerUrl).not.toBe('https://8x8.vc')
  })

  it('second participant uses jaas_fallback tier when vet established cloud tier first', async () => {
    const { generateKeyPairSync } = await import('crypto')
    const { privateKey } = (generateKeyPairSync as any)('rsa', {
      modulusLength: 2048,
      privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
    })

    process.env.JITSI_JAAS_APP_ID = 'vpaas-magic-cookie-test'
    process.env.JITSI_JAAS_KEY_ID = 'vpaas-magic-cookie-test/key1'
    process.env.JITSI_JAAS_PRIVATE_KEY_BASE64 = Buffer.from(privateKey).toString('base64')

    const { redis } = await import('@/lib/redis')

    // Simulate: vet got a jaas_fallback token — cloud tier was agreed
    vi.mocked(redis.get).mockResolvedValueOnce('jaas_fallback')

    const req = new NextRequest('http://localhost:3000/api/video/token?appointmentId=appt-123')
    const res = await GET(req)
    expect(res.status).toBe(200)
    const json = await res.json()

    // Tutor must also land on JaaS cloud
    expect(json.tier).toBe('jaas_fallback')
    expect(json.jitsiServerUrl).toBe('https://8x8.vc')
  })
})

