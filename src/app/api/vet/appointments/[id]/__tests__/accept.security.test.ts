import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '../accept/route'
import * as supabaseServerModule from '@/lib/supabase/server'
import * as supabaseAdminModule from '@/lib/supabase/admin'
import * as insertNotifModule from '@/lib/notifications/insert'
import * as pubsubModule from '@/lib/pubsub/appointmentPublisher'

describe('POST /api/vet/appointments/[id]/accept — Race Safety & Rollback (SEC-01, SEC-34, SEC-43)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  function setupAcceptMocks(options: {
    appointmentUpdateResult: { data: any; error: any }
    existingConv?: { id: string; metadata: Record<string, unknown> } | null
  }) {
    const msgDeleteEqSpy = vi.fn().mockResolvedValue({ error: null })
    const convDeleteEqSpy = vi.fn().mockResolvedValue({ error: null })
    const insertNotifSpy = vi.spyOn(insertNotifModule, 'insertNotification').mockResolvedValue(true)
    const publishSpy = vi.spyOn(pubsubModule, 'publishAppointmentConfirmed').mockResolvedValue(undefined)

    vi.spyOn(supabaseServerModule, 'createClient').mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-vet-1' } }, error: null }),
      },
    } as any)

    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === 'profiles') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: { id: 'vet-1', full_name: 'Dra. López', role: 'veterinarian' },
                  error: null,
                }),
              }),
            }),
          }
        }
        if (table === 'appointments') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: { vet_id: 'vet-1' }, error: null }),
                single: vi.fn().mockResolvedValue({
                  data: {
                    id: 'appt-1',
                    vet_id: 'vet-1',
                    pet_id: 'pet-1',
                    status: 'pending',
                    appointment_date: '2026-10-15',
                    appointment_time: '11:00:00',
                    is_virtual: false,
                    modality: 'presencial',
                    reason: 'Control',
                    pets: { name: 'Luna', species: 'dog' },
                    profiles: { id: 'owner-1', full_name: 'Ana', email: 'ana@test.com', user_id: 'u-owner' },
                  },
                  error: null,
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  select: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue(options.appointmentUpdateResult),
                  }),
                }),
              }),
            }),
          }
        }
        if (table === 'conversations') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  order: vi.fn().mockReturnValue({
                    limit: vi.fn().mockReturnValue({
                      maybeSingle: vi.fn().mockResolvedValue({
                        data: options.existingConv ?? null,
                        error: null,
                      }),
                    }),
                  }),
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockResolvedValue({ error: null }),
            }),
            insert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: 'conv-new-1' }, error: null }),
              }),
            }),
            delete: vi.fn().mockReturnValue({
              eq: convDeleteEqSpy,
            }),
          }
        }
        if (table === 'conversation_messages') {
          return {
            insert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: 'msg-inserted-99' }, error: null }),
              }),
            }),
            delete: vi.fn().mockReturnValue({
              eq: msgDeleteEqSpy,
            }),
          }
        }
        return {}
      }),
    }

    vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockAdmin as any)

    return { msgDeleteEqSpy, convDeleteEqSpy, insertNotifSpy, publishSpy }
  }

  it('returns 409 without sending notifications and deletes ONLY inserted message on concurrent accept race (SEC-01, SEC-34, SEC-43)', async () => {
    const { msgDeleteEqSpy, convDeleteEqSpy, insertNotifSpy, publishSpy } = setupAcceptMocks({
      existingConv: { id: 'conv-existing-1', metadata: { foo: 'bar' } },
      appointmentUpdateResult: { data: null, error: null },
    })

    const req = new NextRequest('http://localhost/api/vet/appointments/appt-1/accept', {
      method: 'POST',
      body: JSON.stringify({}),
    })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-1' }) })

    expect(res.status).toBe(409)
    expect(msgDeleteEqSpy).toHaveBeenCalledTimes(1)
    expect(msgDeleteEqSpy).toHaveBeenCalledWith('id', 'msg-inserted-99')
    expect(convDeleteEqSpy).not.toHaveBeenCalled()
    expect(insertNotifSpy).not.toHaveBeenCalled()
    expect(publishSpy).not.toHaveBeenCalled()
  })

  it('returns 500 and deletes ONLY inserted message on DB error in existing conversation', async () => {
    const { msgDeleteEqSpy, convDeleteEqSpy } = setupAcceptMocks({
      existingConv: { id: 'conv-existing-1', metadata: {} },
      appointmentUpdateResult: { data: null, error: { message: 'DB failure' } },
    })

    const req = new NextRequest('http://localhost/api/vet/appointments/appt-1/accept', {
      method: 'POST',
      body: JSON.stringify({}),
    })
    const res = await POST(req, { params: Promise.resolve({ id: 'appt-1' }) })

    expect(res.status).toBe(500)
    expect(msgDeleteEqSpy).toHaveBeenCalledWith('id', 'msg-inserted-99')
    expect(convDeleteEqSpy).not.toHaveBeenCalled()
  })
})
