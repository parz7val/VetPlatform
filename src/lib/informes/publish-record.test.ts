import { describe, it, expect, vi, beforeEach } from 'vitest'
import { publishRecord } from './publish-record'
import * as insertNotificationModule from '@/lib/notifications/insert'
import { NOTIFICATION_TYPES } from '@/lib/notifications/constants'
import * as prescriptionIdempotencyModule from '@/lib/informes/prescription-idempotency'

vi.mock('@/lib/notifications/insert', () => ({
  insertNotification: vi.fn().mockResolvedValue(true),
}))

vi.mock('@/lib/informes/prescription-idempotency', async () => {
  const actual = await vi.importActual<typeof import('@/lib/informes/prescription-idempotency')>(
    '@/lib/informes/prescription-idempotency'
  )
  return {
    ...actual,
    insertPrescriptionForPublish: vi.fn(),
  }
})

describe('publishRecord', () => {
  const mockProfile = { id: 'vet-123', role: 'veterinarian', full_name: 'Dr. John Doe' }
  const mockRecordId = 'rec-456'
  const mockPetId = 'pet-789'
  const mockOwnerId = 'owner-999'

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns 404 if record is not found', async () => {
    const mockAdmin = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          }),
        }),
      }),
    }

    const result = await publishRecord({
      admin: mockAdmin as any,
      recordId: mockRecordId,
      profile: mockProfile,
    })

    expect(result.ok).toBe(false)
    expect(result.status).toBe(404)
    expect(result.error).toBe('Informe no encontrado')
  })

  it('returns 403 if vet is neither record author nor superadmin', async () => {
    const mockAdmin = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: mockRecordId, vet_id: 'other-vet', is_published: false },
              error: null,
            }),
          }),
        }),
      }),
    }

    const result = await publishRecord({
      admin: mockAdmin as any,
      recordId: mockRecordId,
      profile: mockProfile,
    })

    expect(result.ok).toBe(false)
    expect(result.status).toBe(403)
    expect(result.error).toContain('No tienes permisos')
  })

  it('returns alreadyPublished: true immediately if record is already published', async () => {
    const mockAdmin = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: mockRecordId, vet_id: mockProfile.id, is_published: true },
              error: null,
            }),
          }),
        }),
      }),
    }

    const result = await publishRecord({
      admin: mockAdmin as any,
      recordId: mockRecordId,
      profile: mockProfile,
    })

     expect(result.ok).toBe(true)
    expect(result.alreadyPublished).toBe(true)
    expect(prescriptionIdempotencyModule.insertPrescriptionForPublish).not.toHaveBeenCalled()
  })

  it('publishes record atomically, generates prescription, and notifies owner when medications exist', async () => {
    const existingDraft = {
      id: mockRecordId,
      vet_id: mockProfile.id,
      pet_id: mockPetId,
      is_published: false,
      visit_date: '2026-09-04',
      medications: [{ name: 'Amoxicilina', dose: '250mg' }],
    }

    const updatedPublished = {
      ...existingDraft,
      is_published: true,
      published_at: '2026-09-04T12:00:00.000Z',
    }

    vi.mocked(prescriptionIdempotencyModule.insertPrescriptionForPublish).mockResolvedValue({
      outcome: 'inserted',
    })

    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === 'medical_records') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: existingDraft, error: null }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                not: vi.fn().mockReturnValue({
                  select: vi.fn().mockResolvedValue({ data: [updatedPublished], error: null }),
                }),
              }),
            }),
          }
        }
        if (table === 'pets') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: { owner_id: mockOwnerId, name: 'Firulais' },
                  error: null,
                }),
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { owner_id: mockOwnerId, name: 'Firulais' },
                  error: null,
                }),
              }),
            }),
          }
        }
        return {}
      }),
    }

    const result = await publishRecord({
      admin: mockAdmin as any,
      recordId: mockRecordId,
      profile: mockProfile,
    })

     expect(result.ok).toBe(true)
    expect(result.prescriptionCreated).toBe(true)
    expect(result.record).toEqual(updatedPublished)

    // Verify prescription idempotency helper was invoked with source_record_id
    expect(prescriptionIdempotencyModule.insertPrescriptionForPublish).toHaveBeenCalledTimes(1)
    expect(prescriptionIdempotencyModule.insertPrescriptionForPublish).toHaveBeenCalledWith(
      mockAdmin,
      expect.objectContaining({
        pet_id: mockPetId,
        vet_id: mockProfile.id,
        source_record_id: mockRecordId,
        medications: [{ name: 'Amoxicilina', dose: '250mg' }],
      })
    )

    // Verify notifications were sent (RECORD_PUBLISHED and PRESCRIPTION_READY)
    expect(insertNotificationModule.insertNotification).toHaveBeenCalledTimes(2)
    expect(insertNotificationModule.insertNotification).toHaveBeenCalledWith(
      mockAdmin,
      expect.objectContaining({
        recipient_id: mockOwnerId,
        type: NOTIFICATION_TYPES.RECORD_PUBLISHED,
      })
    )
    expect(insertNotificationModule.insertNotification).toHaveBeenCalledWith(
      mockAdmin,
      expect.objectContaining({
        recipient_id: mockOwnerId,
        type: NOTIFICATION_TYPES.PRESCRIPTION_READY,
      })
    )
  })

  it('publishes without generating prescription when medications array is empty', async () => {
    const existingDraft = {
      id: mockRecordId,
      vet_id: mockProfile.id,
      pet_id: mockPetId,
      is_published: false,
      visit_date: '2026-09-04',
      medications: [],
    }

    const updatedPublished = {
      ...existingDraft,
      is_published: true,
    }

    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === 'medical_records') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: existingDraft, error: null }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                not: vi.fn().mockReturnValue({
                  select: vi.fn().mockResolvedValue({ data: [updatedPublished], error: null }),
                }),
              }),
            }),
          }
        }
        if (table === 'pets') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: { owner_id: mockOwnerId, name: 'Firulais' },
                  error: null,
                }),
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { owner_id: mockOwnerId, name: 'Firulais' },
                  error: null,
                }),
              }),
            }),
          }
        }
        return {}
      }),
    }

    const result = await publishRecord({
      admin: mockAdmin as any,
      recordId: mockRecordId,
      profile: mockProfile,
    })

     expect(result.ok).toBe(true)
    expect(result.prescriptionCreated).toBe(false)
    expect(prescriptionIdempotencyModule.insertPrescriptionForPublish).not.toHaveBeenCalled()

    // Only 1 notification: RECORD_PUBLISHED, no PRESCRIPTION_READY
    expect(insertNotificationModule.insertNotification).toHaveBeenCalledTimes(1)
    expect(insertNotificationModule.insertNotification).toHaveBeenCalledWith(
      mockAdmin,
      expect.objectContaining({
        recipient_id: mockOwnerId,
        type: NOTIFICATION_TYPES.RECORD_PUBLISHED,
      })
    )
  })

  it('handles race conditions gracefully when another process publishes concurrently', async () => {
    const existingDraft = {
      id: mockRecordId,
      vet_id: mockProfile.id,
      pet_id: mockPetId,
      is_published: false,
    }

    const reloadedPublished = {
      ...existingDraft,
      is_published: true,
    }

    const medicalRecordsMock = {
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn()
            .mockResolvedValueOnce({ data: existingDraft, error: null })
            .mockResolvedValueOnce({ data: reloadedPublished, error: null }),
        }),
      }),
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          not: vi.fn().mockReturnValue({
            select: vi.fn().mockResolvedValue({ data: [], error: null }),
          }),
        }),
      }),
    }

    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === 'medical_records') return medicalRecordsMock
        return {}
      }),
    }

    const result = await publishRecord({
      admin: mockAdmin as any,
      recordId: mockRecordId,
      profile: mockProfile,
    })

    expect(result.ok).toBe(true)
    expect(result.alreadyPublished).toBe(true)
    expect(result.record).toEqual(reloadedPublished)
  })

  it('strips non-allowlisted immutable/ownership keys from contentPatch (SEC-11)', async () => {
    const existingDraft = {
      id: mockRecordId,
      vet_id: mockProfile.id,
      pet_id: mockPetId,
      is_published: false,
      visit_date: '2026-09-04',
      medications: [],
    }

    const updateSpy = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        not: vi.fn().mockReturnValue({
          select: vi.fn().mockResolvedValue({ data: [{ ...existingDraft, is_published: true }], error: null }),
        }),
      }),
    })

    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === 'medical_records') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: existingDraft, error: null }),
              }),
            }),
            update: updateSpy,
          }
        }
        if (table === 'pets') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: { owner_id: mockOwnerId, name: 'Toby' }, error: null }),
              }),
            }),
          }
        }
        return {}
      }),
    }

    const result = await publishRecord({
      admin: mockAdmin as any,
      recordId: mockRecordId,
      profile: mockProfile,
      contentPatch: {
        notes: 'Observación válida',
        pet_id: 'hijacked-pet-id',
        vet_id: 'hijacked-vet-id',
        id: 'hijacked-id',
      },
    })

    expect(result.ok).toBe(true)
    const updatePayload = updateSpy.mock.calls[0][0]
    expect(updatePayload.notes).toBe('Observación válida')
    expect(updatePayload.pet_id).toBeUndefined()
    expect(updatePayload.vet_id).toBeUndefined()
    expect(updatePayload.id).toBeUndefined()
  })
})
