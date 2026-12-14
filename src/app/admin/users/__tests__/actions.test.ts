import { describe, it, expect, vi, beforeEach } from 'vitest'
import { deleteUserAccount, toggleUserTesterStatus, getUserAuditLogs } from '../actions'

let mockUser: { id: string } | null = { id: 'superadmin-id' }
let mockRequesterProfile: { role: string } | null = { role: 'superadmin' }
let mockTargetProfile: { role: string } | null = { role: 'veterinarian' }
let mockDeleteUserError: any = null
let mockAuditLogs: any[] = []

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn().mockImplementation(() => ({
    auth: {
      getUser: vi.fn().mockImplementation(() => Promise.resolve({ data: { user: mockUser }, error: null })),
    },
  })),
}))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn().mockImplementation(() => ({
    auth: {
      admin: {
        deleteUser: vi.fn().mockImplementation(() => Promise.resolve({ error: mockDeleteUserError })),
      },
    },
    from: vi.fn().mockImplementation((table: string) => {
      if (table === 'profiles') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockImplementation((field: string, val: string) => {
            return {
              single: vi.fn().mockImplementation(() => {
                if (val === 'superadmin-id') {
                  return Promise.resolve({ data: mockRequesterProfile, error: null })
                }
                return Promise.resolve({ data: mockTargetProfile, error: null })
              }),
              maybeSingle: vi.fn().mockImplementation(() => {
                if (val === 'superadmin-id') {
                  return Promise.resolve({ data: mockRequesterProfile, error: null })
                }
                return Promise.resolve({ data: mockTargetProfile, error: null })
              }),
            }
          }),
          update: vi.fn().mockImplementation(() => ({
            eq: vi.fn().mockImplementation(() => Promise.resolve({ error: null })),
          })),
        }
      }
      if (table === 'audit_logs') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          limit: vi.fn().mockImplementation(() => Promise.resolve({ data: mockAuditLogs, error: null })),
          insert: vi.fn().mockImplementation((row: any) => {
            mockAuditLogs.push(row)
            return Promise.resolve({ error: null })
          }),
        }
      }
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
      }
    }),
  })),
}))

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

describe('Admin Users Server Actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = { id: 'superadmin-id' }
    mockRequesterProfile = { role: 'superadmin' }
    mockTargetProfile = { role: 'veterinarian' }
    mockDeleteUserError = null
    mockAuditLogs = []
  })

  describe('deleteUserAccount', () => {
    it('rejects if user is not authenticated', async () => {
      mockUser = null
      const res = await deleteUserAccount('target-id')
      expect(res.success).toBe(false)
      expect(res.error).toBe('No autorizado')
    })

    it('rejects if requester is not superadmin', async () => {
      mockRequesterProfile = { role: 'veterinarian' }
      const res = await deleteUserAccount('target-id')
      expect(res.success).toBe(false)
      expect(res.error).toBe('Permisos insuficientes')
    })

    it('prevents administrator self-deletion', async () => {
      const res = await deleteUserAccount('superadmin-id')
      expect(res.success).toBe(false)
      expect(res.error).toContain('No puedes eliminar tu propia cuenta')
    })

    it('protects against deleting other superadmin accounts', async () => {
      mockTargetProfile = { role: 'superadmin' }
      const res = await deleteUserAccount('other-superadmin-id')
      expect(res.success).toBe(false)
      expect(res.error).toContain('No se puede eliminar una cuenta con rol de superadministrador')
    })

    it('successfully deletes normal user accounts', async () => {
      mockTargetProfile = { role: 'veterinarian' }
      const res = await deleteUserAccount('regular-vet-id')
      expect(res.success).toBe(true)
    })
  })

  describe('toggleUserTesterStatus', () => {
    it('rejects non-superadmins', async () => {
      mockRequesterProfile = { role: 'pet_owner' }
      const res = await toggleUserTesterStatus('target-id', true)
      expect(res.success).toBe(false)
      expect(res.error).toBe('Permisos insuficientes')
    })

    it('updates tester status and writes to audit_logs', async () => {
      const res = await toggleUserTesterStatus('target-id', true)
      expect(res.success).toBe(true)
      expect(mockAuditLogs.length).toBeGreaterThan(0)
      expect(mockAuditLogs[0]).toMatchObject({
        action: 'toggle_tester',
        target_user_id: 'target-id',
        new_values: { is_tester: true },
      })
    })
  })

  describe('getUserAuditLogs', () => {
    it('returns logs for superadmins', async () => {
      mockAuditLogs = [
        { id: 'log-1', action: 'toggle_tester', created_at: '2026-09-04T00:00:00Z' }
      ]
      const res = await getUserAuditLogs('target-id')
      expect(res.success).toBe(true)
      expect(res.logs).toHaveLength(1)
    })
  })
})
