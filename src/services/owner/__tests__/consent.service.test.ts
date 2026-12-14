import { describe, it, expect, vi, beforeEach } from 'vitest'

// ─── Mock state ───────────────────────────────────────────────────────────────
let mockUser: { id: string } | null = { id: 'user-owner-1' }
let mockOwnerProfile: unknown = { id: 'owner-1', role: 'pet_owner' }

let mockUpsertError: unknown = null
let mockSelectData: unknown[] = []
let mockSelectError: unknown = null

const mockSupabase = {
  auth: {
    getUser: vi.fn(async () => ({ data: { user: mockUser }, error: null }))
  },
  from: vi.fn((table: string) => {
    if (table === 'profiles') {
      return {
        select: () => ({
          eq: () => ({
            single: async () => ({ data: mockOwnerProfile, error: null }),
            maybeSingle: async () => ({ data: mockOwnerProfile, error: null })
          })
        })
      }
    }
    if (table === 'access_requests') {
      const builder: any = {
        select: () => builder,
        eq: () => builder,
        order: () => builder,
        then: (resolve: any) => resolve({ data: mockSelectData, error: mockSelectError })
      }
      return builder
    }
    if (table === 'medical_consents') {
      const builder: any = {
        select: () => builder,
        upsert: () => ({
          select: () => ({
            single: async () => ({
              data: mockUpsertError ? null : {
                id: 'c-1', owner_id: 'owner-1', vet_id: 'vet-123',
                can_prescribe: true, can_view_history: true, status: 'active'
              },
              error: mockUpsertError
            })
          })
        }),
        delete: () => builder,
        eq: () => builder,
        limit: async () => ({ data: mockSelectData, error: mockSelectError }),
        then: (resolve: any) => resolve({ data: mockSelectData, error: mockSelectError })
      }
      return builder
    }
    return {}
  })
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => mockSupabase)
}))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(() => mockSupabase)
}))

import {
  grantMedicalConsent,
  revokeMedicalConsent,
  checkMedicalConsent,
  getMedicalConsents,
  getPendingAccessRequests
} from '../consent.service'

describe('Consent Domain Service (Owner Module) — Unit Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = { id: 'user-owner-1' }
    mockOwnerProfile = { id: 'owner-1', role: 'pet_owner' }
    mockUpsertError = null
    mockSelectError = null
    mockSelectData = []
    mockSelectError = null
  })

  // ─── grantMedicalConsent ──────────────────────────────────────────────────
  describe('grantMedicalConsent', () => {
    it('succeeds when authenticated owner grants consent to a vet', async () => {
      const result = await grantMedicalConsent({
        vetId: 'vet-123',
        canPrescribe: true,
        canViewHistory: true
      })
      expect(result.success).toBe(true)
    })

    it('rejects when user is not authenticated', async () => {
      mockUser = null
      const result = await grantMedicalConsent({
        vetId: 'vet-123',
        canPrescribe: true,
        canViewHistory: true
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toMatch(/autorizado/i)
      }
    })

    it('rejects when user is not a pet_owner', async () => {
      mockOwnerProfile = { id: 'vet-1', role: 'veterinarian' }
      const result = await grantMedicalConsent({
        vetId: 'vet-123',
        canPrescribe: true,
        canViewHistory: true
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toMatch(/acceso denegado/i)
      }
    })

    it('returns error when DB upsert fails', async () => {
      mockUpsertError = { message: 'Constraint failure' }
      const result = await grantMedicalConsent({
        vetId: 'vet-123',
        canPrescribe: true,
        canViewHistory: true
      })
      expect(result.success).toBe(false)
    })
  })

  // ─── revokeMedicalConsent ─────────────────────────────────────────────────
  describe('revokeMedicalConsent', () => {
    it('succeeds when authenticated owner revokes consent from a vet', async () => {
      const result = await revokeMedicalConsent({ vetId: 'vet-123' })
      expect(result.success).toBe(true)
    })

    it('rejects when user is not authenticated', async () => {
      mockUser = null
      const result = await revokeMedicalConsent({ vetId: 'vet-123' })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toMatch(/autorizado/i)
      }
    })
  })

  // ─── checkMedicalConsent ──────────────────────────────────────────────────
  describe('checkMedicalConsent', () => {
    it('returns isRevoked: true when explicit revocation is found in DB', async () => {
      mockSelectData = [{
        id: 'consent-1',
        owner_id: 'owner-1',
        vet_id: 'vet-123',
        can_prescribe: false,
        can_view_history: false,
        status: 'revoked'
      }]
      const result = await checkMedicalConsent({ ownerId: 'owner-1', vetId: 'vet-123' })
      expect(result.isRevoked).toBe(true)
      expect(result.canPrescribe).toBe(false)
    })

    it('returns isRevoked: false, canPrescribe: true when active consent exists', async () => {
      mockSelectData = [{
        id: 'consent-1',
        owner_id: 'owner-1',
        vet_id: 'vet-123',
        can_prescribe: true,
        can_view_history: true,
        status: 'active'
      }]
      const result = await checkMedicalConsent({ ownerId: 'owner-1', vetId: 'vet-123' })
      expect(result.isRevoked).toBe(false)
      expect(result.canPrescribe).toBe(true)
    })

    it('returns default permissions when no consent record exists', async () => {
      mockSelectData = []
      const result = await checkMedicalConsent({ ownerId: 'owner-1', vetId: 'vet-123' })
      expect(result.isRevoked).toBe(false)
      expect(result.canPrescribe).toBe(true)
    })
  })

  // ─── getMedicalConsents ───────────────────────────────────────────────────
  describe('getMedicalConsents', () => {
    it('returns list of consents for authenticated owner', async () => {
      mockSelectData = [
        { id: 'c-1', vet_id: 'vet-1', can_prescribe: true, status: 'active' }
      ]
      const result = await getMedicalConsents()
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toHaveLength(1)
      }
    })
  })

  // ─── getPendingAccessRequests ─────────────────────────────────────────────
  describe('getPendingAccessRequests (Anti-IDOR)', () => {
    it('returns requests for authenticated owner without explicit argument', async () => {
      mockSelectData = [
        { id: 'req-1', status: 'pending', profiles: { full_name: 'Dr. Vet' } }
      ]
      const result = await getPendingAccessRequests()
      expect(result.success).toBe(true)
      if (result.success && result.data) {
        expect(result.data).toHaveLength(1)
        expect(result.data[0].id).toBe('req-1')
      }
    })

    it('allows querying when passed tutorProfileId matches authenticated owner', async () => {
      mockSelectData = [
        { id: 'req-1', status: 'pending', profiles: { full_name: 'Dr. Vet' } }
      ]
      const result = await getPendingAccessRequests('owner-1')
      expect(result.success).toBe(true)
    })

    it('rejects with IDOR error when passed tutorProfileId belongs to another tutor', async () => {
      const result = await getPendingAccessRequests('victim-owner-999')
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toMatch(/Acceso denegado/i)
      }
    })

    it('rejects when user is not authenticated', async () => {
      mockUser = null
      const result = await getPendingAccessRequests()
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toMatch(/autorizado/i)
      }
    })
  })
})

