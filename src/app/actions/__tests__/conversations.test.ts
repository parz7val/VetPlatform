import { describe, it, expect, vi, beforeEach } from 'vitest'

let mockUser: { id: string } | null = { id: 'user-1' }
let mockProfile: unknown = { id: 'prof-1', role: 'pet_owner' }
let mockMessage: unknown = null
let mockConversation: unknown = null

const mockSupabase = {
  auth: {
    getUser: vi.fn(async () => ({ data: { user: mockUser }, error: null }))
  },
  from: vi.fn((table: string) => {
    if (table === 'profiles') {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: mockProfile, error: null })
          })
        })
      }
    }
    if (table === 'conversations') {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: mockConversation, error: null })
          })
        })
      }
    }
    if (table === 'conversation_messages') {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: mockMessage, error: null }),
            order: () => ({
              limit: async () => ({ data: mockMessage ? [mockMessage] : [], error: null })
            })
          })
        })
      }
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
  getConversationMessageAction,
  getConversationMessagesAction
} from '../conversations'

describe('Conversations Server Actions — Anti-IDOR Unit Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = { id: 'user-1' }
    mockProfile = { id: 'prof-1', role: 'pet_owner' }
    mockMessage = {
      id: 'msg-1',
      conversation_id: 'conv-100',
      sender_profile_id: 'prof-1',
      sender_role: 'pet_owner',
      body: 'Hola doctor',
      attachment_path: null,
      read_by_recipient: false,
      created_at: new Date().toISOString(),
      profiles: { full_name: 'Tutor Juan' }
    }
    mockConversation = {
      owner_id: 'prof-1',
      vet_id: 'prof-vet-2'
    }
  })

  describe('getConversationMessageAction', () => {
    it('returns message when authenticated user is the owner participant', async () => {
      const res = await getConversationMessageAction('msg-1')
      expect(res.success).toBe(true)
      if (res.success && res.message) {
        expect(res.message.id).toBe('msg-1')
        expect(res.message.body).toBe('Hola doctor')
      }
    })

    it('returns message when authenticated user is the vet participant', async () => {
      mockProfile = { id: 'prof-vet-2', role: 'veterinarian' }
      const res = await getConversationMessageAction('msg-1')
      expect(res.success).toBe(true)
    })

    it('returns message when authenticated user is superadmin', async () => {
      mockProfile = { id: 'prof-admin-99', role: 'superadmin' }
      const res = await getConversationMessageAction('msg-1')
      expect(res.success).toBe(true)
    })

    it('rejects with IDOR error when user is not a participant in the conversation', async () => {
      mockProfile = { id: 'intruder-prof-3', role: 'pet_owner' }
      const res = await getConversationMessageAction('msg-1')
      expect(res.success).toBe(false)
      if (!res.success) {
        expect(res.error).toMatch(/Acceso denegado/i)
      }
    })

    it('rejects when user is unauthenticated', async () => {
      mockUser = null
      const res = await getConversationMessageAction('msg-1')
      expect(res.success).toBe(false)
      if (!res.success) {
        expect(res.error).toMatch(/autorizado/i)
      }
    })

    it('returns error when message does not exist', async () => {
      mockMessage = null
      const res = await getConversationMessageAction('non-existent')
      expect(res.success).toBe(false)
      if (!res.success) {
        expect(res.error).toMatch(/no encontrado/i)
      }
    })
  })

  describe('getConversationMessagesAction', () => {
    it('returns list of messages when user is authorized participant', async () => {
      const res = await getConversationMessagesAction('conv-100')
      expect(res.success).toBe(true)
      if (res.success && res.messages) {
        expect(res.messages).toHaveLength(1)
      }
    })

    it('rejects when user is not a participant of the conversation', async () => {
      mockProfile = { id: 'intruder-prof-3', role: 'pet_owner' }
      const res = await getConversationMessagesAction('conv-100')
      expect(res.success).toBe(false)
      if (!res.success) {
        expect(res.error).toMatch(/Acceso denegado/i)
      }
    })
  })
})
