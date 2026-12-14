import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '../route'

let mockUser: { id: string } | null = { id: 'superadmin-id' }
let mockProfile: { role: string } | null = { role: 'superadmin' }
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
    from: vi.fn().mockImplementation((table: string) => {
      if (table === 'profiles') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockImplementation(() => Promise.resolve({ data: mockProfile, error: null })),
          update: vi.fn().mockImplementation(() => ({
            eq: vi.fn().mockImplementation(() => Promise.resolve({ error: null })),
          })),
        }
      }
      if (table === 'audit_logs') {
        return {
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

describe('POST /api/admin/toggle-tester', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = { id: 'superadmin-id' }
    mockProfile = { role: 'superadmin' }
    mockAuditLogs = []
  })

  it('rejects unauthenticated requests with 401', async () => {
    mockUser = null
    const req = new NextRequest('http://localhost:3000/api/admin/toggle-tester', {
      method: 'POST',
      body: JSON.stringify({ userId: 'u1', isTester: true }),
    })
    const res = await POST(req)
    expect(res.status).toBe(401)
  })

  it('rejects non-superadmins with 403', async () => {
    mockProfile = { role: 'veterinarian' }
    const req = new NextRequest('http://localhost:3000/api/admin/toggle-tester', {
      method: 'POST',
      body: JSON.stringify({ userId: 'u1', isTester: true }),
    })
    const res = await POST(req)
    expect(res.status).toBe(403)
  })

  it('validates required userId with 400', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/toggle-tester', {
      method: 'POST',
      body: JSON.stringify({ isTester: true }),
    })
    const res = await POST(req)
    expect(res.status).toBe(400)
  })

  it('updates tester mode and records audit log for superadmin', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/toggle-tester', {
      method: 'POST',
      body: JSON.stringify({ userId: 'u-100', isTester: true }),
    })
    const res = await POST(req)
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.ok).toBe(true)
    expect(mockAuditLogs.length).toBeGreaterThan(0)
    expect(mockAuditLogs[0]).toMatchObject({
      action: 'toggle_tester',
      target_user_id: 'u-100',
      new_values: { is_tester: true },
    })
  })
})
