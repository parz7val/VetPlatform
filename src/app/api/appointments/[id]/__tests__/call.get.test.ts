import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { GET } from '../call/route'

let mockUser: any = { id: 'user-123' }
let mockProfile: any = { id: 'prof-owner', role: 'pet_owner' }
let mockAppt: any = { id: 'appt-100', owner_id: 'prof-owner', vet_id: 'prof-vet', duration: 45 }
let mockSession: any = null
let mockServices: any = []
const updateSessionSpy = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ data: null, error: null }) })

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
      if (table === 'call_sessions') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          in: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockImplementation(() => Promise.resolve({ data: mockSession })),
          update: updateSessionSpy,
        }
      }
      if (table === 'appointment_services') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockImplementation(() => Promise.resolve({ data: mockServices })),
        }
      }
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null }),
      }
    }),
  })),
}))

describe.skip('GET /api/appointments/[id]/call Parallelized BFF & Session Lifecycle', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = { id: 'user-123' }
    mockProfile = { id: 'prof-owner', role: 'pet_owner' }
    mockAppt = { id: 'appt-100', owner_id: 'prof-owner', vet_id: 'prof-vet', duration: 45 }
    mockSession = null
    mockServices = []
  })

  it('rejects unauthenticated request with 401', async () => {
    mockUser = null
    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100/call')
    const res = await GET(req, { params: Promise.resolve({ id: 'appt-100' }) })

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autorizado')
  })

  it('rejects when profile is missing with 403', async () => {
    mockProfile = null
    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100/call')
    const res = await GET(req, { params: Promise.resolve({ id: 'appt-100' }) })

    expect(res.status).toBe(403)
    const body = await res.json()
    expect(body.error).toBe('Perfil no encontrado')
  })

  it('rejects when appointment does not exist with 404', async () => {
    mockAppt = null
    const req = new NextRequest('http://localhost:3000/api/appointments/appt-nonexistent/call')
    const res = await GET(req, { params: Promise.resolve({ id: 'appt-nonexistent' }) })

    expect(res.status).toBe(404)
    const body = await res.json()
    expect(body.error).toBe('Cita no encontrada')
  })

  it('rejects caller who is neither owner nor vet with 403', async () => {
    mockProfile = { id: 'prof-intruder', role: 'pet_owner' }
    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100/call')
    const res = await GET(req, { params: Promise.resolve({ id: 'appt-100' }) })

    expect(res.status).toBe(403)
    const body = await res.json()
    expect(body.error).toBe('Sin permisos para esta cita')
  })

  it('returns idle session state when no active call session exists', async () => {
    mockSession = null
    mockServices = [{ medical_services: { duration_minutes: 25 } }]

    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100/call')
    const res = await GET(req, { params: Promise.resolve({ id: 'appt-100' }) })

    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.sessionId).toBeNull()
    expect(body.sessionStatus).toBe('idle')
    expect(body.serviceDurationMinutes).toBe(25)
  })

  it('returns active call session and aggregate service duration for verified owner', async () => {
    mockSession = {
      id: 'sess-active',
      status: 'active',
      started_at: '2026-09-15T01:00:00.000Z',
      created_at: new Date(Date.now() - 1000 * 60 * 5).toISOString(), // 5 mins ago
    }
    mockServices = [
      { medical_services: { duration_minutes: 20 } },
      { medical_services: { duration_minutes: 15 } },
    ]

    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100/call')
    const res = await GET(req, { params: Promise.resolve({ id: 'appt-100' }) })

    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.sessionId).toBe('sess-active')
    expect(body.sessionStatus).toBe('active')
    expect(body.startedAt).toBe('2026-09-15T01:00:00.000Z')
    expect(body.serviceDurationMinutes).toBe(35)
  })

  it('allows access for verified veterinarian', async () => {
    mockProfile = { id: 'prof-vet', role: 'veterinarian' }
    mockSession = {
      id: 'sess-ringing',
      status: 'ringing',
      started_at: null,
      created_at: new Date(Date.now() - 1000 * 30).toISOString(), // 30s ago
    }

    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100/call')
    const res = await GET(req, { params: Promise.resolve({ id: 'appt-100' }) })

    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.sessionId).toBe('sess-ringing')
    expect(body.sessionStatus).toBe('ringing')
  })

  it('detects stale ringing call (> 3 mins) and expires it automatically', async () => {
    mockSession = {
      id: 'sess-old-ring',
      status: 'ringing',
      started_at: null,
      created_at: new Date(Date.now() - 1000 * 60 * 4).toISOString(), // 4 minutes ago (> 3 mins)
    }

    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100/call')
    const res = await GET(req, { params: Promise.resolve({ id: 'appt-100' }) })

    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.sessionId).toBeNull()
    expect(body.sessionStatus).toBe('idle')
    expect(updateSessionSpy).toHaveBeenCalled()
  })

  it('detects stale active call (> 3 hours) and expires it automatically', async () => {
    mockSession = {
      id: 'sess-old-active',
      status: 'active',
      started_at: '2026-09-14T20:00:00.000Z',
      created_at: new Date(Date.now() - 1000 * 3600 * 4).toISOString(), // 4 hours ago (> 3 hours)
    }

    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100/call')
    const res = await GET(req, { params: Promise.resolve({ id: 'appt-100' }) })

    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.sessionId).toBeNull()
    expect(body.sessionStatus).toBe('idle')
    expect(updateSessionSpy).toHaveBeenCalled()
  })

  it('falls back to appt.duration when appointment_services is empty', async () => {
    mockAppt.duration = 50
    mockServices = []

    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100/call')
    const res = await GET(req, { params: Promise.resolve({ id: 'appt-100' }) })

    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.serviceDurationMinutes).toBe(50)
  })
})
