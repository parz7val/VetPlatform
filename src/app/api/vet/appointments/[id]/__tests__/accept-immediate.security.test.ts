import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '../accept-immediate/route'

let mockUser: any = { id: 'user-vet', email: 'vet@example.com' }
let mockProfile: any = { id: 'prof-vet', role: 'veterinarian', full_name: 'Dr. Veterinario', avatar_url: 'https://avatar.com/vet.png' }
let mockAppt: any = {
  id: 'appt-200',
  pet_id: 'pet-1',
  owner_id: 'prof-owner',
  vet_id: null,
  appointment_date: '2026-09-14',
  appointment_time: '20:00:00',
  is_virtual: true,
  status: 'pending',
  appointment_type: 'inmediata',
  pets: { name: 'Luna' },
}
let mockExistingSession: any = null

const updateSpy = vi.fn().mockImplementation(() => ({
  eq: vi.fn().mockImplementation(() => ({
    eq: vi.fn().mockImplementation(() => ({
      select: vi.fn().mockImplementation(() => ({
        maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'appt-200' }, error: null }),
      })),
    })),
  })),
}))

const sessionUpdateSpy = vi.fn().mockReturnValue({
  eq: vi.fn().mockResolvedValue({ data: { id: 'sess-1' }, error: null }),
})

const sessionInsertSpy = vi.fn().mockResolvedValue({ data: { id: 'sess-new' }, error: null })

const insertNotifSpy = vi.fn().mockResolvedValue({ data: { id: 'notif-1' }, error: null })
const publishSpy = vi.fn().mockResolvedValue(undefined)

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
          single: vi.fn().mockImplementation(() => Promise.resolve({ data: mockAppt, error: mockAppt ? null : { message: 'Not found' } })),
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
          insert: sessionInsertSpy,
          update: sessionUpdateSpy,
        }
      }
      if (table === 'notifications') {
        return {
          insert: insertNotifSpy,
        }
      }
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        update: vi.fn().mockReturnThis(),
        insert: vi.fn().mockReturnThis(),
      }
    }),
  })),
}))

vi.mock('@/lib/notifications/insert', () => ({
  insertNotification: vi.fn().mockImplementation((...args) => insertNotifSpy(...args)),
}))

vi.mock('@/lib/pubsub/appointmentPublisher', () => ({
  publishAppointmentConfirmed: vi.fn().mockImplementation((...args) => publishSpy(...args)),
}))

describe('Security: POST /api/vet/appointments/[id]/accept-immediate', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = { id: 'user-vet', email: 'vet@example.com' }
    mockProfile = { id: 'prof-vet', role: 'veterinarian', full_name: 'Dr. Veterinario', avatar_url: 'https://avatar.com/vet.png' }
    mockAppt = {
      id: 'appt-200',
      pet_id: 'pet-1',
      owner_id: 'prof-owner',
      vet_id: null,
      appointment_date: '2026-09-14',
      appointment_time: '20:00:00',
      is_virtual: true,
      status: 'pending',
      appointment_type: 'inmediata',
      pets: { name: 'Luna' },
    }
    mockExistingSession = null
  })

  it('rejects unauthenticated caller with 401', async () => {
    mockUser = null
    const req = new NextRequest('http://localhost:3000/api/vet/appointments/appt-200/accept-immediate', { method: 'POST' })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-200' }) })
    expect(res.status).toBe(401)
  })

  it('rejects non-veterinarian role with 403', async () => {
    mockProfile = { id: 'prof-owner', role: 'pet_owner', full_name: 'Tutor Juan' }
    const req = new NextRequest('http://localhost:3000/api/vet/appointments/appt-200/accept-immediate', { method: 'POST' })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-200' }) })
    expect(res.status).toBe(403)
  })

  it('returns 404 when appointment does not exist', async () => {
    mockAppt = null
    const req = new NextRequest('http://localhost:3000/api/vet/appointments/appt-none/accept-immediate', { method: 'POST' })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-none' }) })
    expect(res.status).toBe(404)
  })

  it('rejects non-immediate appointment_type with 400', async () => {
    mockAppt.appointment_type = 'programada'
    const req = new NextRequest('http://localhost:3000/api/vet/appointments/appt-200/accept-immediate', { method: 'POST' })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-200' }) })
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/solo aplica para citas de tipo inmediata/i)
  })

  it('rejects when appointment is assigned to another veterinarian with 409', async () => {
    mockAppt.vet_id = 'prof-other-vet'
    const req = new NextRequest('http://localhost:3000/api/vet/appointments/appt-200/accept-immediate', { method: 'POST' })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-200' }) })
    expect(res.status).toBe(409)
    const data = await res.json()
    expect(data.error).toMatch(/ya fue tomada por otro profesional/i)
  })

  it('rejects when appointment is in terminal state (completed/cancelled/expired) with 409', async () => {
    mockAppt.status = 'completed'
    mockAppt.vet_id = 'prof-vet'
    const req = new NextRequest('http://localhost:3000/api/vet/appointments/appt-200/accept-immediate', { method: 'POST' })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-200' }) })
    expect(res.status).toBe(409)
    const data = await res.json()
    expect(data.error).toMatch(/ya no est[aá] disponible/i)
  })

  it('allows vet to accept a pending immediate appointment and activates call session', async () => {
    mockAppt.status = 'pending'
    mockAppt.vet_id = null

    const req = new NextRequest('http://localhost:3000/api/vet/appointments/appt-200/accept-immediate', { method: 'POST' })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-200' }) })
    expect(res.status).toBe(200)

    const data = await res.json()
    expect(data.success).toBe(true)
    expect(data.status).toBe('confirmed')

    // Verifies appointment update to confirmed
    expect(updateSpy).toHaveBeenCalled()

    // Verifies call session was created as active
    expect(sessionInsertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        appointment_id: 'appt-200',
        status: 'active',
        started_by_role: 'vet',
      })
    )

    // Verifies notification was sent to owner
    expect(insertNotifSpy).toHaveBeenCalled()

    // Verifies pubsub event was emitted
    expect(publishSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerId: 'prof-owner',
        appointmentId: 'appt-200',
        petName: 'Luna',
      })
    )
  })

  it('allows assigned vet to accept an immediate appointment that is already confirmed', async () => {
    mockAppt.status = 'confirmed'
    mockAppt.vet_id = 'prof-vet'
    mockExistingSession = { id: 'sess-existing', status: 'ringing' }

    const req = new NextRequest('http://localhost:3000/api/vet/appointments/appt-200/accept-immediate', { method: 'POST' })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-200' }) })
    expect(res.status).toBe(200)

    const data = await res.json()
    expect(data.success).toBe(true)
    expect(data.status).toBe('confirmed')

    // Verifies existing call session was updated to active
    expect(sessionUpdateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'active',
      })
    )

    // Verifies notification was sent to owner
    expect(insertNotifSpy).toHaveBeenCalled()
  })
})
