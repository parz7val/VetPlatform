import { describe, it, expect, vi, beforeEach } from 'vitest'

let mockUser: { id: string } | null = { id: 'user-1' }
let mockProfile: { id: string } | null = { id: 'prof-1' }
let mockNotifications: Array<{
  id: string
  recipient_id: string
  title: string
  body: string
  is_read: boolean
  created_at: string
}> = []

const mockSupabase = {
  auth: {
    getUser: vi.fn(async () => ({ data: { user: mockUser }, error: null })),
  },
}

const mockAdmin = {
  from: vi.fn((table: string) => {
    if (table === 'profiles') {
      return {
        select: () => ({
          eq: () => ({
            single: async () => {
              if (!mockProfile) return { data: null, error: new Error('Profile not found') }
              return { data: mockProfile, error: null }
            },
          }),
        }),
      }
    }

    if (table === 'notifications') {
      return {
        select: () => ({
          eq: (field: string, val: string | boolean) => ({
            eq: (field2: string, val2: string | boolean) => ({
              order: () => ({
                limit: async (lim: number) => {
                  const filtered = mockNotifications.filter(
                    n => n[field as keyof typeof n] === val && n[field2 as keyof typeof n] === val2
                  ).slice(0, lim)
                  return { data: filtered, error: null }
                },
              }),
            }),
          }),
        }),
        update: (values: Record<string, unknown>) => ({
          eq: (field1: string, val1: string | boolean) => ({
            eq: (field2: string, val2: string | boolean) => {
              // Can be chained with .select().maybeSingle() OR called directly (for markAll)
              const match = mockNotifications.find(
                n => n[field1 as keyof typeof n] === val1 && n[field2 as keyof typeof n] === val2
              )
              if (match) {
                Object.assign(match, values)
              }
              return {
                select: () => ({
                  maybeSingle: async () => ({
                    data: match ? { id: match.id } : null,
                    error: null,
                  }),
                }),
                then: (resolve: (arg: { error: null }) => void) => {
                  resolve({ error: null })
                },
                error: null,
              }
            },
          }),
        }),
      }
    }

    return {}
  }),
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => mockSupabase),
}))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(() => mockAdmin),
}))

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

import {
  getUnreadNotificationsAction,
  markNotificationAsReadAction,
  markAllNotificationsAsReadAction,
} from '../notifications'

describe('Notifications Server Actions — Anti-BOLA & Session Governance', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = { id: 'user-1' }
    mockProfile = { id: 'prof-1' }
    mockNotifications = [
      {
        id: 'notif-1',
        recipient_id: 'prof-1',
        title: 'Cita confirmada',
        body: 'Tu cita está lista',
        is_read: false,
        created_at: new Date().toISOString(),
      },
      {
        id: 'notif-victim',
        recipient_id: 'prof-victim-99',
        title: 'Cita ajena',
        body: 'Datos privados de otro usuario',
        is_read: false,
        created_at: new Date().toISOString(),
      },
    ]
  })

  describe('getUnreadNotificationsAction', () => {
    it('returns only notifications belonging to the authenticated profile', async () => {
      const res = await getUnreadNotificationsAction()
      expect(res.success).toBe(true)
      if (res.success) {
        expect(res.data).toHaveLength(1)
        expect(res.data[0].id).toBe('notif-1')
        expect(res.data[0].recipient_id).toBe('prof-1')
      }
    })

    it('rejects when unauthenticated', async () => {
      mockUser = null
      const res = await getUnreadNotificationsAction()
      expect(res.success).toBe(false)
      if (!res.success) {
        expect(res.error).toMatch(/autorizado/i)
      }
    })
  })

  describe('markNotificationAsReadAction (Anti-BOLA/Anti-IDOR)', () => {
    it('marks notification as read if owned by the authenticated profile', async () => {
      const res = await markNotificationAsReadAction('notif-1')
      expect(res.success).toBe(true)
      const target = mockNotifications.find(n => n.id === 'notif-1')
      expect(target?.is_read).toBe(true)
    })

    it('rejects and blocks BOLA/IDOR attempt to mark a notification of another user', async () => {
      // Intruding user prof-1 tries to mark notif-victim (recipient_id = prof-victim-99)
      const res = await markNotificationAsReadAction('notif-victim')
      expect(res.success).toBe(false)
      if (!res.success) {
        expect(res.error).toMatch(/no autorizada/i)
      }
      const target = mockNotifications.find(n => n.id === 'notif-victim')
      expect(target?.is_read).toBe(false)
    })

    it('rejects when notification ID is empty', async () => {
      const res = await markNotificationAsReadAction('')
      expect(res.success).toBe(false)
    })

    it('rejects when unauthenticated', async () => {
      mockUser = null
      const res = await markNotificationAsReadAction('notif-1')
      expect(res.success).toBe(false)
    })
  })

  describe('markAllNotificationsAsReadAction', () => {
    it('marks all unread notifications for authenticated profile', async () => {
      const res = await markAllNotificationsAsReadAction()
      expect(res.success).toBe(true)
      const ownNotif = mockNotifications.find(n => n.id === 'notif-1')
      expect(ownNotif?.is_read).toBe(true)
      // Victim notif remains untouched
      const victimNotif = mockNotifications.find(n => n.id === 'notif-victim')
      expect(victimNotif?.is_read).toBe(false)
    })

    it('rejects when unauthenticated', async () => {
      mockUser = null
      const res = await markAllNotificationsAsReadAction()
      expect(res.success).toBe(false)
    })
  })
})
