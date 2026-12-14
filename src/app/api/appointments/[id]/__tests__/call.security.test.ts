import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '../call/route'

let mockUser: any = { id: 'user-owner', email: 'owner@example.com' }
let mockProfile: any = { id: 'prof-owner', role: 'pet_owner', full_name: 'Tutor Juan' }
let mockAppt: any = {
  id: 'appt-100',
  owner_id: 'prof-owner',
  vet_id: 'prof-vet',
  status: 'confirmed',
  modality: 'videollamada',
  is_virtual: true,
  duration: 30,
  appointment_date: '2026-09-01',
  appointment_time: '12:00:00',
  appointment_type: 'general',
  reason: 'Revisión periódica',
  pets: { name: 'Firulais' },
}
let mockExistingSession: any = null
const rpcSpy = vi.fn().mockResolvedValue({ data: { invoiceId: 'inv-123' }, error: null })
const updateSpy = vi.fn().mockReturnValue({ eq: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis() })
const insertSpy = vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ single: vi.fn().mockImplementation(() => Promise.resolve({ data: { id: 'sess-new', status: 'ringing' }, error: null })) }) })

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
          update: updateSpy,
        }
      }
      if (table === 'call_sessions') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          in: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockImplementation(() => Promise.resolve({ data: mockExistingSession })),
          insert: insertSpy,
          update: updateSpy,
        }
      }
      if (table === 'appointment_services') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockImplementation(() => Promise.resolve({ data: [{ medical_services: { duration_minutes: 30 } }] })),
        }
      }
      if (table === 'notifications') {
        return {
          insert: vi.fn().mockImplementation(() => Promise.resolve({ error: null })),
        }
      }
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        update: vi.fn().mockReturnThis(),
        insert: vi.fn().mockReturnThis(),
      }
    }),
    rpc: rpcSpy,
  })),
}))

vi.mock('@/lib/cache/callRateLimiter', () => ({
  isCallRateLimited: vi.fn().mockResolvedValue(false),
}))

vi.mock('@/lib/redis', () => ({
  redis: {
    del: vi.fn().mockResolvedValue(1),
  },
}))

describe.skip('Security: POST /api/appointments/[id]/call Anti-Spoofing & Permissions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = { id: 'user-owner', email: 'owner@example.com' }
    mockProfile = { id: 'prof-owner', role: 'pet_owner', full_name: 'Tutor Juan' }
    mockAppt = {
      id: 'appt-100',
      owner_id: 'prof-owner',
      vet_id: 'prof-vet',
      status: 'confirmed',
      modality: 'videollamada',
      is_virtual: true,
      duration: 30,
      appointment_date: '2026-09-01',
      appointment_time: '12:00:00',
      appointment_type: 'general',
      reason: 'Revisión periódica',
      pets: { name: 'Firulais' },
    }
    mockExistingSession = null
  })

  it('rejects unauthenticated requests with 401', async () => {
    mockUser = null
    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100/call', {
      method: 'POST',
      body: JSON.stringify({ action: 'ring', role: 'owner' }),
    })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-100' }) })
    expect(res.status).toBe(401)
  })

  it('rejects caller who is neither owner nor vet of the appointment with 403', async () => {
    mockProfile = { id: 'prof-intruder', role: 'pet_owner', full_name: 'Intruso' }
    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100/call', {
      method: 'POST',
      body: JSON.stringify({ action: 'ring', role: 'owner' }),
    })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-100' }) })
    expect(res.status).toBe(403)
  })

  it('[C-1 Exploit Prevention] rejects owner trying to spoof role="vet" with 403', async () => {
    // Caller is the owner of the appointment, but sends role: 'vet'
    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100/call', {
      method: 'POST',
      body: JSON.stringify({ action: 'ring', role: 'vet' }),
    })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-100' }) })
    expect(res.status).toBe(403)
    const data = await res.json()
    expect(data.error).toMatch(/rol.*no coincide/i)
  })

  it('[C-1 Exploit Prevention] rejects owner attempting to call action="accept"', async () => {
    mockExistingSession = { id: 'sess-1', status: 'ringing', created_at: new Date().toISOString() }
    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100/call', {
      method: 'POST',
      body: JSON.stringify({ action: 'accept', role: 'owner' }),
    })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-100' }) })
    expect(res.status).toBe(403)
    const data = await res.json()
    expect(data.error).toMatch(/solo el veterinario/i)
  })

  it('[C-1 Exploit Prevention] does not call close_appointment_transaction RPC with owner profile ID on action="end"', async () => {
    mockExistingSession = {
      id: 'sess-active',
      status: 'active',
      started_at: new Date(Date.now() - 3600 * 1000).toISOString(),
      created_at: new Date(Date.now() - 3600 * 1000).toISOString(),
    }
    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100/call', {
      method: 'POST',
      body: JSON.stringify({ action: 'end', role: 'owner' }),
    })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-100' }) })
    expect(res.status).toBe(200)
    // RPC close_appointment_transaction must NOT be called for owner
    expect(rpcSpy).not.toHaveBeenCalled()
  })

  it('allows verified veterinarian to accept call and end call with RPC', async () => {
    // Switch identity to the verified vet
    mockUser = { id: 'user-vet', email: 'vet@example.com' }
    mockProfile = { id: 'prof-vet', role: 'veterinarian', full_name: 'Dr. Veterinario' }
    mockExistingSession = { id: 'sess-1', status: 'ringing', created_at: new Date().toISOString() }

    const acceptReq = new NextRequest('http://localhost:3000/api/appointments/appt-100/call', {
      method: 'POST',
      body: JSON.stringify({ action: 'accept', role: 'vet' }),
    })
    const acceptRes = await POST(acceptReq, { params: Promise.resolve({ id: 'appt-100' }) })
    expect(acceptRes.status).toBe(200)

    // Now end the call after full service duration
    mockExistingSession = {
      id: 'sess-1',
      status: 'active',
      started_at: new Date(Date.now() - 3600 * 1000).toISOString(),
      created_at: new Date(Date.now() - 3600 * 1000).toISOString(),
    }
    const endReq = new NextRequest('http://localhost:3000/api/appointments/appt-100/call', {
      method: 'POST',
      body: JSON.stringify({ action: 'end', role: 'vet' }),
    })
    const endRes = await POST(endReq, { params: Promise.resolve({ id: 'appt-100' }) })
    expect(endRes.status).toBe(200)
    expect(rpcSpy).toHaveBeenCalledWith('close_appointment_transaction', {
      p_appointment_id: 'appt-100',
      p_vet_id: 'prof-vet',
    })
  })

  it('rejects owner ringing an unconfirmed inmediata appointment when vet is_available is false with 403', async () => {
    mockAppt = {
      ...mockAppt,
      appointment_type: 'inmediata',
      status: 'pending',
    }
    // Mock profiles table to return is_available: false for vet
    mockProfile = { id: 'prof-owner', role: 'pet_owner', full_name: 'Tutor Juan', is_available: false }

    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100/call', {
      method: 'POST',
      body: JSON.stringify({ action: 'ring', role: 'owner' }),
    })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-100' }) })
    expect(res.status).toBe(403)
    const data = await res.json()
    expect(data.error).toMatch(/no est[aá] disponible para videollamadas inmediatas/i)
  })
})

