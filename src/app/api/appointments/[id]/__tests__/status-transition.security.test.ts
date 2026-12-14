import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { PATCH } from '../route'

let mockUser: any = { id: 'user-owner', email: 'owner@example.com' }
let mockProfile: any = { id: 'prof-owner', role: 'pet_owner', full_name: 'Tutor Juan' }
let mockAppt: any = {
  id: 'appt-100',
  owner_id: 'prof-owner',
  vet_id: 'prof-vet',
  status: 'pending',
  appointment_date: '2026-09-01',
  appointment_time: '12:00:00',
  is_virtual: true,
  pets: { name: 'Firulais' },
  profiles: { full_name: 'Tutor Juan', email: 'owner@example.com' },
}

const createUpdateChain = () => {
  const chain: any = {
    eq: vi.fn().mockImplementation(() => chain),
    then: (resolve: any) => Promise.resolve({ error: null, count: 1 }).then(resolve),
    catch: (reject: any) => Promise.resolve({ error: null, count: 1 }).catch(reject),
  }
  return chain
}
const updateSpy = vi.fn().mockImplementation(() => createUpdateChain())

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
          maybeSingle: vi.fn().mockImplementation(() => Promise.resolve({ data: mockProfile })),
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
  insertNotification: vi.fn().mockResolvedValue(true),
}))

vi.mock('@/lib/pubsub/appointmentPublisher', () => ({
  publishAppointmentConfirmed: vi.fn().mockResolvedValue(true),
}))

vi.mock('@/services/appointments.service', () => ({
  cancelAppointment: vi.fn().mockResolvedValue({ success: true }),
}))

describe('Security: PATCH /api/appointments/[id] Role-Based Status Transitions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = { id: 'user-owner', email: 'owner@example.com' }
    mockProfile = { id: 'prof-owner', role: 'pet_owner', full_name: 'Tutor Juan' }
    mockAppt = {
      id: 'appt-100',
      owner_id: 'prof-owner',
      vet_id: 'prof-vet',
      status: 'pending',
      appointment_date: '2026-09-01',
      appointment_time: '12:00:00',
      is_virtual: true,
      pets: { name: 'Firulais' },
      profiles: { full_name: 'Tutor Juan', email: 'owner@example.com' },
    }
  })

  it('[C-2 Exploit Prevention] rejects pet owner attempting to self-confirm appointment', async () => {
    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100', {
      method: 'PATCH',
      body: JSON.stringify({ status: 'confirmed' }),
    })
    const res = await PATCH(req, { params: Promise.resolve({ id: 'appt-100' }) })
    expect(res.status).toBe(403)
    const data = await res.json()
    expect(data.error).toMatch(/no permitid|solo pueden cancelar/i)
  })

  it('[C-2 Exploit Prevention] rejects pet owner attempting to self-complete appointment', async () => {
    mockAppt.status = 'confirmed'
    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100', {
      method: 'PATCH',
      body: JSON.stringify({ status: 'completed' }),
    })
    const res = await PATCH(req, { params: Promise.resolve({ id: 'appt-100' }) })
    expect(res.status).toBe(403)
  })

  it('allows assigned veterinarian to confirm pending appointment', async () => {
    mockUser = { id: 'user-vet', email: 'vet@example.com' }
    mockProfile = { id: 'prof-vet', role: 'veterinarian', full_name: 'Dr. Veterinario' }
    mockAppt.status = 'pending'

    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100', {
      method: 'PATCH',
      body: JSON.stringify({ status: 'confirmed' }),
    })
    const res = await PATCH(req, { params: Promise.resolve({ id: 'appt-100' }) })
    expect(res.status).toBe(200)
    expect(updateSpy).toHaveBeenCalled()
  })

  it('allows assigned veterinarian to complete confirmed appointment', async () => {
    mockUser = { id: 'user-vet', email: 'vet@example.com' }
    mockProfile = { id: 'prof-vet', role: 'veterinarian', full_name: 'Dr. Veterinario' }
    mockAppt.status = 'confirmed'

    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100', {
      method: 'PATCH',
      body: JSON.stringify({ status: 'completed' }),
    })
    const res = await PATCH(req, { params: Promise.resolve({ id: 'appt-100' }) })
    expect(res.status).toBe(200)
  })

  it('allows assigned veterinarian to complete pending appointment directly', async () => {
    mockUser = { id: 'user-vet', email: 'vet@example.com' }
    mockProfile = { id: 'prof-vet', role: 'veterinarian', full_name: 'Dr. Veterinario' }
    mockAppt.status = 'pending'

    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100', {
      method: 'PATCH',
      body: JSON.stringify({ status: 'completed' }),
    })
    const res = await PATCH(req, { params: Promise.resolve({ id: 'appt-100' }) })
    expect(res.status).toBe(200)
    expect(updateSpy).toHaveBeenCalled()
  })

  it('rejects modifications when appointment is in terminal state', async () => {
    mockUser = { id: 'user-vet', email: 'vet@example.com' }
    mockProfile = { id: 'prof-vet', role: 'veterinarian', full_name: 'Dr. Veterinario' }
    mockAppt.status = 'completed'

    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100', {
      method: 'PATCH',
      body: JSON.stringify({ status: 'confirmed' }),
    })
    const res = await PATCH(req, { params: Promise.resolve({ id: 'appt-100' }) })
    expect(res.status).toBe(409)
  })
})
