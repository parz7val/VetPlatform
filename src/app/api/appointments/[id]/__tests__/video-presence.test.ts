import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '../video-presence/route'

let mockUser: any = { id: 'user-vet-123' }
let mockProfile: any = { id: 'prof-vet-123', user_id: 'user-vet-123', role: 'veterinarian', full_name: 'Dr. House' }
let mockAppt: any = {
  id: 'appt-999',
  owner_id: 'prof-owner-456',
  vet_id: 'prof-vet-123',
  status: 'confirmed',
  is_virtual: true,
  modality: 'videollamada',
  pets: { name: 'Firulais' }
}

const upsertSpy = vi.fn().mockImplementation(() => ({
  select: vi.fn().mockResolvedValue({ data: [{ id: 'telehealth-1' }], error: null })
}))

const updateAppointmentsSpy = vi.fn().mockImplementation(() => ({
  eq: vi.fn().mockReturnValue({
    eq: vi.fn().mockReturnValue({
      select: vi.fn().mockResolvedValue({ data: [{ id: 'appt-999' }], error: null })
    })
  })
}))

const insertNotifSpy = vi.fn().mockResolvedValue({ data: null, error: null })

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn().mockImplementation(() => ({
    auth: {
      getUser: vi.fn().mockImplementation(() => Promise.resolve({ data: { user: mockUser } }))
    }
  }))
}))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn().mockImplementation(() => ({
    from: vi.fn().mockImplementation((table: string) => {
      if (table === 'profiles') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({ data: mockProfile, error: null })
        }
      }
      if (table === 'appointments') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({ data: mockAppt, error: null }),
          update: updateAppointmentsSpy
        }
      }
      if (table === 'telehealth_sessions') {
        return {
          upsert: upsertSpy
        }
      }
      if (table === 'conversations') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'conv-123' }, error: null })
        }
      }
      if (table === 'notifications') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          in: vi.fn().mockReturnThis(),
          gte: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          insert: insertNotifSpy
        }
      }
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        update: vi.fn().mockReturnThis(),
        insert: vi.fn().mockReturnThis(),
      }
    })
  }))
}))

describe.skip('POST /api/appointments/[id]/video-presence', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = { id: 'user-vet-123' }
    mockProfile = { id: 'prof-vet-123', user_id: 'user-vet-123', role: 'veterinarian', full_name: 'Dr. House' }
    mockAppt = {
      id: 'appt-999',
      owner_id: 'prof-owner-456',
      vet_id: 'prof-vet-123',
      status: 'confirmed',
      is_virtual: true,
      modality: 'videollamada',
      pets: { name: 'Firulais' }
    }
  })

  it('rejects invalid roles with 400', async () => {
    const req = new NextRequest('http://localhost:3000/api/appointments/appt-999/video-presence', {
      method: 'POST',
      body: JSON.stringify({ role: 'hacker' })
    })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-999' }) })
    expect(res.status).toBe(400)
    const json = await res.json()
    expect(json.error).toBe('Rol inválido')
  })

  it('rejects unauthenticated user with 401', async () => {
    mockUser = null
    const req = new NextRequest('http://localhost:3000/api/appointments/appt-999/video-presence', {
      method: 'POST',
      body: JSON.stringify({ role: 'vet' })
    })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-999' }) })
    expect(res.status).toBe(401)
  })

  it('rejects user who is not a participant with 403', async () => {
    mockProfile = { id: 'prof-stranger', user_id: 'user-stranger', role: 'veterinarian', full_name: 'Intruder' }
    const req = new NextRequest('http://localhost:3000/api/appointments/appt-999/video-presence', {
      method: 'POST',
      body: JSON.stringify({ role: 'vet' })
    })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-999' }) })
    expect(res.status).toBe(403)
  })

  it('updates telehealth_sessions when vet joins and sends notification to owner', async () => {
    const req = new NextRequest('http://localhost:3000/api/appointments/appt-999/video-presence', {
      method: 'POST',
      body: JSON.stringify({ role: 'vet' })
    })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-999' }) })
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.ok).toBe(true)

    expect(upsertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        appointment_id: 'appt-999',
        vet_joined: true,
        is_virtual: true,
        modality: 'videollamada'
      }),
      { onConflict: 'appointment_id' }
    )

    expect(insertNotifSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        recipient_id: 'prof-owner-456',
        sender_id: 'prof-vet-123',
        type: 'video_call_waiting'
      })
    )
  })

  it('updates telehealth_sessions when owner joins and sends notification to vet', async () => {
    mockUser = { id: 'user-owner-456' }
    mockProfile = { id: 'prof-owner-456', user_id: 'user-owner-456', role: 'pet_owner', full_name: 'Tutor Juan' }

    const req = new NextRequest('http://localhost:3000/api/appointments/appt-999/video-presence', {
      method: 'POST',
      body: JSON.stringify({ role: 'owner' })
    })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-999' }) })
    expect(res.status).toBe(200)

    expect(upsertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        appointment_id: 'appt-999',
        owner_joined: true,
        is_virtual: true,
        modality: 'videollamada'
      }),
      { onConflict: 'appointment_id' }
    )

    expect(insertNotifSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        recipient_id: 'prof-vet-123',
        sender_id: 'prof-owner-456',
        type: 'video_call_waiting'
      })
    )
  })

  it('falls back to updating appointments directly if telehealth_sessions update errors', async () => {
    upsertSpy.mockReturnValueOnce({
      select: vi.fn().mockResolvedValue({ data: null, error: { message: 'Table error' } })
    })

    const req = new NextRequest('http://localhost:3000/api/appointments/appt-999/video-presence', {
      method: 'POST',
      body: JSON.stringify({ role: 'vet' })
    })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-999' }) })
    expect(res.status).toBe(200)

    expect(updateAppointmentsSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        vet_joined: true
      })
    )
  })
})
