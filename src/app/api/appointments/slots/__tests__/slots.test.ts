import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { GET } from '../route'
import * as supabaseServerModule from '@/lib/supabase/server'
import * as supabaseAdminModule from '@/lib/supabase/admin'

vi.mock('@/lib/utils/appointments-reconciliation', () => ({
  reconcileExpiredAppointments: vi.fn().mockResolvedValue(undefined),
}))

describe.skip('GET /api/appointments/slots — Availability & Expiration Unit Tests', () => {
  let mockUser: any = { id: 'user-tutor-1' }
  let mockTakenAppts: any[] = []

  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = { id: 'user-tutor-1' }
    mockTakenAppts = []

    vi.spyOn(supabaseServerModule, 'createClient').mockResolvedValue({
      auth: {
        getUser: vi.fn().mockImplementation(() => Promise.resolve({ data: { user: mockUser } })),
      },
    } as any)

    const mockAdmin = {
      from: vi.fn((table: string) => {
        if (table === 'clinic_schedules') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockResolvedValue({
                    data: [
                      {
                        start_time: '09:00:00',
                        end_time: '11:00:00',
                        slot_duration: 30,
                        buffer_minutes: 0,
                      },
                    ],
                    error: null,
                  }),
                }),
              }),
            }),
          }
        }
        if (table === 'profiles') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'owner-prof-1' }, error: null }),
              }),
            }),
          }
        }
        if (table === 'appointments') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                or: vi.fn().mockImplementation(() => Promise.resolve({ data: mockTakenAppts, error: null })),
                then: (resolve: any) => Promise.resolve({ data: mockTakenAppts, error: null }).then(resolve),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  lt: vi.fn().mockReturnValue({
                    or: vi.fn().mockResolvedValue({ error: null }),
                  }),
                }),
                neq: vi.fn().mockReturnValue({
                  gt: vi.fn().mockReturnValue({
                    lt: vi.fn().mockReturnValue({
                      or: vi.fn().mockResolvedValue({ error: null }),
                    }),
                  }),
                }),
              }),
            }),
          }
        }
        if (table === 'call_sessions') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                not: vi.fn().mockReturnValue({
                  order: vi.fn().mockReturnValue({
                    limit: vi.fn().mockResolvedValue({ data: [], error: null }),
                  }),
                }),
              }),
            }),
          }
        }
        return {}
      }),
    }

    vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockAdmin as any)
  })

  it('rechaza llamadas no autenticadas con 401', async () => {
    mockUser = null
    const req = new NextRequest('http://localhost:3000/api/appointments/slots?vetId=a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11&date=2026-09-25')
    const res = await GET(req)
    expect(res.status).toBe(401)
  })

  it('marca como ocupado un slot con cita confirmed', async () => {
    mockTakenAppts = [
      {
        appointment_time: '09:00:00',
        duration: 30,
        status: 'confirmed',
        created_at: new Date().toISOString(),
        appointment_services: [],
      },
    ]

    const req = new NextRequest('http://localhost:3000/api/appointments/slots?vetId=a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11&date=2026-09-25')
    const res = await GET(req)
    expect(res.status).toBe(200)
    const json = await res.json()
    const slot0900 = json.slots.find((s: any) => s.time === '09:00')
    const slot0930 = json.slots.find((s: any) => s.time === '09:30')

    expect(slot0900?.available).toBe(false)
    expect(slot0930?.available).toBe(true)
  })

  it('marca como ocupado un slot con reserva pending reciente (<30m)', async () => {
    mockTakenAppts = [
      {
        appointment_time: '09:30:00',
        duration: 30,
        status: 'pending',
        created_at: new Date(Date.now() - 5 * 60 * 1000).toISOString(), // 5 min ago
        appointment_services: [],
      },
    ]

    const req = new NextRequest('http://localhost:3000/api/appointments/slots?vetId=a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11&date=2026-09-25')
    const res = await GET(req)
    expect(res.status).toBe(200)
    const json = await res.json()
    const slot0930 = json.slots.find((s: any) => s.time === '09:30')

    expect(slot0930?.available).toBe(false)
  })

  it('libera el slot cuando la cita pending fue abandonada (>30m)', async () => {
    mockTakenAppts = [
      {
        appointment_time: '10:00:00',
        duration: 30,
        status: 'pending',
        created_at: new Date(Date.now() - 40 * 60 * 1000).toISOString(), // 40 min ago
        appointment_services: [],
      },
    ]

    const req = new NextRequest('http://localhost:3000/api/appointments/slots?vetId=a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11&date=2026-09-25')
    const res = await GET(req)
    expect(res.status).toBe(200)
    const json = await res.json()
    const slot1000 = json.slots.find((s: any) => s.time === '10:00')

    expect(slot1000?.available).toBe(true)
  })
})
