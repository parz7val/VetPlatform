import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  getConsultationByBookingId,
  updateConsultationNotes
} from '../consultations.service'

const mockConsultation = {
  id: 'c-123',
  booking_id: 'b-123',
  pet_id: 'p-101',
  vet_id: 'v-789',
  reason: 'Chequeo general',
  notes: 'Mascota activa y en buen estado',
  status: 'draft',
  created_at: '2026-09-09T00:00:00Z',
  updated_at: '2026-09-09T00:00:00Z'
}

const mockAdmin = {
  from: vi.fn()
}

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => mockAdmin
}))

describe('Consultations Domain Service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('getConsultationByBookingId returns consultation when found', async () => {
    mockAdmin.from.mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({ data: mockConsultation, error: null })
        })
      })
    })

    const result = await getConsultationByBookingId('b-123')
    expect(result).toEqual(mockConsultation)
  })

  it('getConsultationByBookingId returns null when not found', async () => {
    mockAdmin.from.mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null })
        })
      })
    })

    const result = await getConsultationByBookingId('b-none')
    expect(result).toBeNull()
  })

  it('updateConsultationNotes updates reason and notes', async () => {
    const updateSpy = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ error: null })
    })
    mockAdmin.from.mockReturnValue({
      update: updateSpy
    })

    const result = await updateConsultationNotes('b-123', {
      reason: 'Nuevo motivo',
      notes: 'Nuevas notas clínicas',
      status: 'in_progress'
    })

    expect(result.success).toBe(true)
    expect(updateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        reason: 'Nuevo motivo',
        notes: 'Nuevas notas clínicas',
        status: 'in_progress'
      })
    )
  })
})
