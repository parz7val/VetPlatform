import { describe, it, expect, vi, beforeEach } from 'vitest'

// ─── Mock state ───────────────────────────────────────────────────────────────
let mockUser: { id: string } | null = { id: 'user-vet-1' }
let mockVetProfile: unknown = { id: 'vet-1', role: 'veterinarian' }
let mockOwnerProfile: unknown = { id: 'owner-1', role: 'pet_owner' }

// Responses per operation
let mockDeleteInvitationError: unknown = null
let mockDeleteAccessRequestError: unknown = null
let mockUpdateProfileError: unknown = null
let mockUpdatePetsError: unknown = null

// ─── Mock Supabase client (createClient — uses RLS session) ───────────────────
const mockSupabaseClient = {
  auth: {
    getUser: vi.fn(async () => ({ data: { user: mockUser }, error: null }))
  },
  from: vi.fn()
}

// ─── Mock Admin client ────────────────────────────────────────────────────────
const mockAdminClient = {
  from: vi.fn((table: string) => {
    if (table === 'profiles') {
      return {
        select: () => ({
          eq: () => ({
            single: async () => {
              // Return vet or owner profile based on the current test context
              if ((mockVetProfile as any)?.role === 'veterinarian') {
                return { data: mockVetProfile, error: null }
              }
              return { data: mockOwnerProfile, error: null }
            }
          })
        }),
        update: () => {
          const builder: any = {
            eq: () => builder,
            select: () => Promise.resolve({ data: mockUpdateProfileError ? null : [{ id: 'owner-1' }], error: mockUpdateProfileError }),
            then: (resolve: any) => resolve({ data: mockUpdateProfileError ? null : [{ id: 'owner-1' }], error: mockUpdateProfileError })
          }
          return builder
        }
      }
    }
    if (table === 'invitations') {
      return {
        delete: () => {
          const builder: any = {
            eq: () => builder,
            or: () => builder,
            select: () => Promise.resolve({ data: mockDeleteInvitationError ? null : [{ id: 'inv-123' }], error: mockDeleteInvitationError }),
            then: (resolve: any) => resolve({ data: mockDeleteInvitationError ? null : [{ id: 'inv-123' }], error: mockDeleteInvitationError })
          }
          return builder
        }
      }
    }
    if (table === 'access_requests') {
      return {
        delete: () => {
          const builder: any = {
            eq: () => builder,
            select: () => Promise.resolve({ data: mockDeleteAccessRequestError ? null : [{ id: 'req-456' }], error: mockDeleteAccessRequestError }),
            then: (resolve: any) => resolve({ data: mockDeleteAccessRequestError ? null : [{ id: 'req-456' }], error: mockDeleteAccessRequestError })
          }
          return builder
        }
      }
    }
    if (table === 'pets') {
      return {
        update: () => ({
          eq: () => ({
            eq: () => Promise.resolve({ data: null, error: mockUpdatePetsError })
          })
        })
      }
    }
    return {}
  })
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => mockSupabaseClient)
}))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(() => mockAdminClient)
}))

import {
  revokeInvitation,
  cancelAccessRequest,
  toggleVetAffiliation
} from '../patients.service'

describe('Patients Domain Service (owner) — Anti-IDOR & Role Guard Unit Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = { id: 'user-vet-1' }
    mockVetProfile = { id: 'vet-1', role: 'veterinarian' }
    mockOwnerProfile = { id: 'owner-1', role: 'pet_owner' }
    mockDeleteInvitationError = null
    mockDeleteAccessRequestError = null
    mockUpdateProfileError = null
    mockUpdatePetsError = null
  })

  // ─── revokeInvitation ────────────────────────────────────────────────────
  describe('revokeInvitation', () => {
    it('succeeds when authenticated vet revokes own invitation', async () => {
      const result = await revokeInvitation('inv-123')
      expect(result.success).toBe(true)
    })

    it('rejects when user is not authenticated', async () => {
      mockUser = null
      const result = await revokeInvitation('inv-123')
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toMatch(/autorizado/i)
      }
    })

    it('rejects when authenticated user is not a veterinarian', async () => {
      mockVetProfile = { id: 'owner-1', role: 'pet_owner' }
      const result = await revokeInvitation('inv-123')
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toMatch(/acceso denegado/i)
      }
    })

    it('returns error when DB delete fails', async () => {
      mockDeleteInvitationError = { message: 'DB constraint error' }
      const result = await revokeInvitation('inv-123')
      expect(result.success).toBe(false)
    })
  })

  // ─── cancelAccessRequest ─────────────────────────────────────────────────
  describe('cancelAccessRequest', () => {
    it('succeeds when authenticated vet cancels own access request', async () => {
      const result = await cancelAccessRequest('req-456')
      expect(result.success).toBe(true)
    })

    it('rejects when user is not authenticated', async () => {
      mockUser = null
      const result = await cancelAccessRequest('req-456')
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toMatch(/autorizado/i)
      }
    })

    it('rejects when authenticated user is not a veterinarian', async () => {
      mockVetProfile = { id: 'owner-1', role: 'pet_owner' }
      const result = await cancelAccessRequest('req-456')
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toMatch(/acceso denegado/i)
      }
    })
  })

  // ─── toggleVetAffiliation ────────────────────────────────────────────────
  describe('toggleVetAffiliation', () => {
    beforeEach(() => {
      // For owner tests, override mock to return owner profile
      mockVetProfile = { id: 'owner-1', role: 'pet_owner' }
      mockOwnerProfile = { id: 'owner-1', role: 'pet_owner' }
      // Override admin mock to return owner profile for toggleVetAffiliation
      mockAdminClient.from = vi.fn((table: string) => {
        if (table === 'profiles') {
          return {
            select: () => ({
              eq: () => ({
                single: async () => ({ data: { id: 'owner-1', role: 'pet_owner' }, error: null })
              })
            }),
            update: () => ({
              eq: () => Promise.resolve({ data: null, error: mockUpdateProfileError })
            })
          }
        }
        if (table === 'pets') {
          return {
            update: () => ({
              eq: () => ({
                eq: () => Promise.resolve({ data: null, error: mockUpdatePetsError })
              })
            })
          }
        }
        return {}
      })
    })

    it('activates vet affiliation and syncs pets (nextState: true)', async () => {
      const result = await toggleVetAffiliation('vet-99', true)
      expect(result.success).toBe(true)
    })

    it('deactivates vet affiliation and clears pets (nextState: false)', async () => {
      const result = await toggleVetAffiliation('vet-99', false)
      expect(result.success).toBe(true)
    })

    it('rejects when authenticated user is not a pet_owner', async () => {
      ;(mockAdminClient as any).from = vi.fn((table: string) => {
        if (table === 'profiles') {
          return {
            select: () => ({
              eq: () => ({
                single: async () => ({ data: { id: 'vet-1', role: 'veterinarian' }, error: null })
              })
            })
          }
        }
        return {}
      })
      const result = await toggleVetAffiliation('vet-99', true)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toMatch(/acceso denegado/i)
      }
    })

    it('returns error when profile update fails', async () => {
      mockUpdateProfileError = { message: 'Profile update failed' }
      const result = await toggleVetAffiliation('vet-99', true)
      expect(result.success).toBe(false)
    })
  })
})
