import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { GET } from '../token/route'
import crypto from 'crypto'

let mockUser: any = { id: 'user-123', email: 'owner@example.com' }
let mockProfile: any = { id: 'prof-123', role: 'pet_owner', full_name: 'Juan Tutor' }
let mockAppt: any = {
  id: 'appt-123',
  vet_id: 'vet-456',
  owner_id: 'prof-123',
  status: 'confirmed',
  is_virtual: true,
  modality: 'videollamada',
  appointment_type: 'general',
}
const mockSettings: any = {
  provider: 'jitsi',
  jitsi_server_url: 'https://meet.example.com',
  turn_server_url: 'turn:turn.example.com:3478',
}

// Generate test RSA keypair for JaaS testing
const { privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
})

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn().mockImplementation(() => ({
    auth: {
      getUser: vi.fn().mockImplementation(() => Promise.resolve({ data: { user: mockUser } })),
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

describe('Security: GET /api/video/token Scope, Status & Tier Gating', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = { id: 'user-123', email: 'owner@example.com' }
    mockProfile = { id: 'prof-123', role: 'pet_owner', full_name: 'Juan Tutor' }
    mockAppt = {
      id: 'appt-123',
      vet_id: 'vet-456',
      owner_id: 'prof-123',
      status: 'confirmed',
      is_virtual: true,
      modality: 'videollamada',
      appointment_type: 'general',
    }

    process.env.JITSI_JAAS_APP_ID = 'vpaas-magic-cookie-123'
    process.env.JITSI_JAAS_KEY_ID = 'vpaas-magic-cookie-123/key-1'
    process.env.JITSI_JAAS_PRIVATE_KEY_BASE64 = Buffer.from(privateKey).toString('base64')
    process.env.VIDEO_PROVIDER = 'jaas'
  })

  it('[M-1 Exploit Prevention] rejects video token minting for COMPLETED appointments', async () => {
    mockAppt.status = 'completed'
    const req = new NextRequest('http://localhost:3000/api/video/token?appointmentId=appt-123')
    const res = await GET(req)
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/no se puede acceder.*cita|finaliz/i)
  })

  it('[C-3 Exploit Prevention] strictly scopes JaaS JWT room claim to specific roomSlug and never "*"', async () => {
    const req = new NextRequest('http://localhost:3000/api/video/token?appointmentId=appt-123')
    const res = await GET(req)
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.jwt).toBeDefined()

    // Decode JWT payload
    const payloadBase64 = data.jwt.split('.')[1]
    const payload = JSON.parse(Buffer.from(payloadBase64, 'base64url').toString('utf-8'))

    // The room must NOT be wildcard '*'
    expect(payload.room).not.toBe('*')
    expect(payload.room).toBe('vetplatform-appt123')
  })
})
