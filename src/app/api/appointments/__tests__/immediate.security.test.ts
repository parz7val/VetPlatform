import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '../immediate/route'

let mockUser: any = { id: 'user-tutor', email: 'tutor@example.com' }
let mockProfile: any = { id: 'prof-tutor', role: 'pet_owner', full_name: 'Tutor Juan' }
let mockPet: any = { id: 'pet-1', name: 'Firulais', species: 'Perro', owner_id: 'prof-tutor' }
let mockVet: any = { id: 'prof-vet', role: 'veterinarian', user_id: 'user-vet', is_available: false }
const mockService: any = { id: 'srv-1', price: 50 }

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
      return { select: vi.fn().mockReturnThis() }
    }),
  })),
}))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn().mockImplementation(() => ({
    from: vi.fn().mockImplementation((table: string) => {
      if (table === 'pets') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockImplementation(() => Promise.resolve({ data: mockPet })),
        }
      }
      if (table === 'profiles') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockImplementation(() => Promise.resolve({ data: mockVet })),
        }
      }
      if (table === 'medical_services') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          or: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockImplementation(() => Promise.resolve({ data: mockService })),
        }
      }
      if (table === 'appointments') {
        return {
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockImplementation(() => Promise.resolve({ data: { id: 'appt-imm-1', status: 'confirmed' }, error: null })),
            }),
          }),
        }
      }
      if (table === 'appointment_services' || table === 'notifications') {
        return {
          insert: vi.fn().mockImplementation(() => Promise.resolve({ error: null })),
        }
      }
      return { select: vi.fn().mockReturnThis() }
    }),
  })),
}))

describe('Security: POST /api/appointments/immediate Vet Availability Gating', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = { id: 'user-tutor', email: 'tutor@example.com' }
    mockProfile = { id: 'prof-tutor', role: 'pet_owner', full_name: 'Tutor Juan' }
    mockPet = { id: 'pet-1', name: 'Firulais', species: 'Perro', owner_id: 'prof-tutor' }
    mockVet = { id: 'prof-vet', role: 'veterinarian', user_id: 'user-vet', is_available: false }
  })

  it('[A-3 Exploit Prevention] rejects immediate appointment if veterinarian is NOT available (is_available = false)', async () => {
    mockVet.is_available = false

    const req = new NextRequest('http://localhost:3000/api/appointments/immediate', {
      method: 'POST',
      body: JSON.stringify({ pet_id: 'pet-1', vet_id: 'prof-vet' }),
    })
    const res = await POST(req)
    expect(res.status).toBe(409)
    const data = await res.json()
    expect(data.error).toMatch(/no se encuentra disponible/i)
  })

  it('allows immediate appointment if veterinarian IS available (is_available = true)', async () => {
    mockVet.is_available = true

    const req = new NextRequest('http://localhost:3000/api/appointments/immediate', {
      method: 'POST',
      body: JSON.stringify({ pet_id: 'pet-1', vet_id: 'prof-vet' }),
    })
    const res = await POST(req)
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.appointment).toBeDefined()
  })
})
