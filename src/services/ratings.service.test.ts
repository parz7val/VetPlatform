import { describe, it, expect, vi, beforeEach } from 'vitest'
import { submitVetRating } from './ratings.service'

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(),
}))

describe('Ratings Service — Validation & Invariants', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('rejects ratings below 1', async () => {
    await expect(
      submitVetRating({
        ownerProfileId: 'owner-123',
        vetId: 'vet-123',
        rating: 0,
      })
    ).rejects.toThrow('La calificación debe ser un valor entre 1 y 5 estrellas.')
  })

  it('rejects ratings above 5', async () => {
    await expect(
      submitVetRating({
        ownerProfileId: 'owner-123',
        vetId: 'vet-123',
        rating: 6,
      })
    ).rejects.toThrow('La calificación debe ser un valor entre 1 y 5 estrellas.')
  })
})
