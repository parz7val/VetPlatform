import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '../rate/route'

let mockUser: any = { id: 'user-tutor', email: 'tutor@example.com' }
let mockProfile: any = { id: 'prof-tutor', role: 'pet_owner', full_name: 'Tutor Juan' }
let mockAppt: any = {
  id: 'appt-100',
  owner_id: 'prof-tutor',
  vet_id: 'prof-vet',
  status: 'confirmed',
}

const upsertSpy = vi.fn().mockResolvedValue({ error: null })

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
      if (table === 'appointment_ratings') {
        return {
          upsert: upsertSpy,
        }
      }
      return { select: vi.fn().mockReturnThis() }
    }),
  })),
}))

describe('Security: POST /api/appointments/[id]/rate Status Gating', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = { id: 'user-tutor', email: 'tutor@example.com' }
    mockProfile = { id: 'prof-tutor', role: 'pet_owner', full_name: 'Tutor Juan' }
    mockAppt = {
      id: 'appt-100',
      owner_id: 'prof-tutor',
      vet_id: 'prof-vet',
      status: 'confirmed',
    }
  })

  it('[M-5 Exploit Prevention] rejects rating on CONFIRMED appointment before consultation happens', async () => {
    mockAppt.status = 'confirmed'

    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100/rate', {
      method: 'POST',
      body: JSON.stringify({ rated_by: 'owner', rating: 5, comment: 'Excelente' }),
    })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-100' }) })
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/solo se pueden calificar citas que hayan sido completadas/i)
  })

  it('allows rating on COMPLETED appointment', async () => {
    mockAppt.status = 'completed'

    const req = new NextRequest('http://localhost:3000/api/appointments/appt-100/rate', {
      method: 'POST',
      body: JSON.stringify({ rated_by: 'owner', rating: 5, comment: 'Excelente' }),
    })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-100' }) })
    expect(res.status).toBe(200)
    expect(upsertSpy).toHaveBeenCalled()
  })
})
