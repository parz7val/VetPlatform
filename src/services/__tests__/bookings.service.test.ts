import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  getBookingById,
  getBookingsForOwner,
  getBookingsForVet,
  updateBookingStatus,
  createBooking
} from '../bookings.service'

const mockBooking = {
  id: 'b-123',
  owner_id: 'o-456',
  vet_id: 'v-789',
  pet_id: 'p-101',
  booking_date: '2026-09-10',
  booking_time: '10:00',
  duration_minutes: 30,
  booking_type: 'programada',
  modality: 'presencial',
  is_virtual: false,
  status: 'pending',
  cancellation_reason: null,
  created_at: '2026-09-09T00:00:00Z',
  updated_at: '2026-09-09T00:00:00Z'
}

const mockAdmin = {
  from: vi.fn()
}

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => mockAdmin
}))

describe('Bookings Domain Service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('getBookingById returns booking when found', async () => {
    mockAdmin.from.mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({ data: mockBooking, error: null })
        })
      })
    })

    const result = await getBookingById('b-123')
    expect(result).toEqual(mockBooking)
  })

  it('getBookingById returns null when not found or on error', async () => {
    mockAdmin.from.mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: { message: 'Not found' } })
        })
      })
    })

    const result = await getBookingById('b-none')
    expect(result).toBeNull()
  })

  it('getBookingsForOwner lists bookings', async () => {
    mockAdmin.from.mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({ data: [mockBooking], error: null })
        })
      })
    })

    const result = await getBookingsForOwner('o-456')
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe('b-123')
  })

  it('getBookingsForVet lists bookings for veterinarian', async () => {
    mockAdmin.from.mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({ data: [mockBooking], error: null })
        })
      })
    })

    const result = await getBookingsForVet('v-789')
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe('b-123')
  })

  it('updateBookingStatus updates status and cancellation_reason', async () => {
    const updateSpy = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ error: null })
    })
    mockAdmin.from.mockReturnValue({
      update: updateSpy
    })

    const result = await updateBookingStatus('b-123', 'cancelled', 'Tutor canceló')
    expect(result.success).toBe(true)
    expect(updateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'cancelled',
        cancellation_reason: 'Tutor canceló'
      })
    )
  })

  it('updateBookingStatus rejects unsupported status to prevent appointment constraint violation', async () => {
    const result = await updateBookingStatus('b-123', 'in_progress' as any)
    expect(result.success).toBe(false)
    expect(result.error).toContain("Estado 'in_progress' no admitido")
  })

  it('createBooking inserts new booking', async () => {
    mockAdmin.from.mockReturnValue({
      insert: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: { id: 'b-new-999' }, error: null })
        })
      })
    })

    const result = await createBooking({
      ownerId: 'o-456',
      petId: 'p-101',
      bookingDate: '2026-09-12',
      bookingTime: '15:00',
      bookingType: 'programada',
      modality: 'presencial'
    })

    expect(result.success).toBe(true)
    expect(result.bookingId).toBe('b-new-999')
  })
})
