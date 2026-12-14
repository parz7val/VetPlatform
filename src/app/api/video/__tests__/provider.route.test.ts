import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { GET as getProvider } from '../provider/route'
import { GET as getAdminSettings, POST as postAdminSettings } from '../../admin/video-settings/route'

let mockUser: any = { id: 'user-1' }
let mockProfile: any = { id: 'prof-1', role: 'superadmin' }
let mockSettings: any = { provider: 'jitsi', jitsi_server_url: 'https://meet.example.com', turn_server_url: null }

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn().mockImplementation(() => ({
    auth: {
      getUser: vi.fn().mockImplementation(() => Promise.resolve({ data: { user: mockUser } })),
    },
    from: vi.fn().mockImplementation((table: string) => {
      if (table === 'profiles') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockImplementation(() => Promise.resolve({ data: mockProfile })),
        }
      }
      if (table === 'video_provider_settings') {
        return {
          select: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockImplementation(() => Promise.resolve({ data: mockSettings, error: null })),
          insert: vi.fn().mockImplementation(() => Promise.resolve({ error: null })),
          update: vi.fn().mockImplementation(() => ({ eq: vi.fn().mockResolvedValue({ error: null }) })),
        }
      }
      return { select: vi.fn().mockReturnThis() }
    }),
  })),
}))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn().mockImplementation(() => ({
    from: vi.fn().mockImplementation((table: string) => {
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

describe('Video Provider API Routes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = { id: 'user-1' }
    mockProfile = { id: 'prof-1', role: 'superadmin' }
    mockSettings = { provider: 'jitsi', jitsi_server_url: 'https://meet.example.com', turn_server_url: null }
  })

  describe('GET /api/video/provider', () => {
    it('returns provider jitsi when configured in settings', async () => {
      const res = await getProvider()
      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json.provider).toBe('jitsi')
    })

    it('returns default provider webrtc when settings is empty or not configured', async () => {
      mockSettings = null
      const res = await getProvider()
      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json.provider).toBe('webrtc')
    })

    it('returns webrtc when provider is webrtc without TURN configuration', async () => {
      mockSettings = { provider: 'webrtc', turn_server_url: null }
      const res = await getProvider()
      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json.provider).toBe('webrtc')
    })

    it('returns 401 when not authenticated', async () => {
      mockUser = null
      const res = await getProvider()
      expect(res.status).toBe(401)
    })
  })

  describe('GET & POST /api/admin/video-settings', () => {
    it('returns 403 when user is not superadmin', async () => {
      mockProfile = { id: 'prof-1', role: 'veterinarian' }
      const res = await getAdminSettings()
      expect(res.status).toBe(403)
    })

    it('returns settings when user is superadmin', async () => {
      const res = await getAdminSettings()
      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json.provider).toBe('jitsi')
      expect(json.jitsi_server_url).toBe('https://meet.example.com')
    })

    it('validates provider in POST', async () => {
      const req = new NextRequest('http://localhost:3000/api/admin/video-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: 'invalid-provider' }),
      })
      const res = await postAdminSettings(req)
      expect(res.status).toBe(400)
      const json = await res.json()
      expect(json.error).toBe('Proveedor inválido')
    })

    it('updates provider successfully for superadmin', async () => {
      const req = new NextRequest('http://localhost:3000/api/admin/video-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: 'webrtc', jitsi_server_url: 'https://meet.example.com/' }),
      })
      const res = await postAdminSettings(req)
      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json.ok).toBe(true)
    })
  })
})
