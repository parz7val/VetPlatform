import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import { GET } from '../route'
import * as sseHelpers from '@/lib/pubsub/sseHelpers'

let mockUser: any = { id: 'user-owner-123' }
let mockProfile: any = { id: 'prof-owner-123' }
let authError: any = null

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn().mockImplementation(() => ({
    auth: {
      getUser: vi.fn().mockImplementation(() => Promise.resolve({ data: { user: mockUser }, error: authError })),
    },
    from: vi.fn().mockImplementation(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockImplementation(() => Promise.resolve({ data: mockProfile })),
    })),
  })),
}))

describe('GET /api/owner/events Route Handler', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    mockUser = { id: 'user-owner-123' }
    mockProfile = { id: 'prof-owner-123' }
    authError = null
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('rejects unauthenticated requests with 401', async () => {
    mockUser = null
    const req = new NextRequest('http://localhost:3000/api/owner/events')
    const res = await GET(req)
    expect(res.status).toBe(401)
  })

  it('returns text/event-stream headers and initializes SSE stream', async () => {
    const req = new NextRequest('http://localhost:3000/api/owner/events')
    const res = await GET(req)
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('text/event-stream')
    expect(res.headers.get('Cache-Control')).toContain('no-cache')
    expect(res.headers.get('X-Accel-Buffering')).toBe('no')

    const reader = res.body?.getReader()
    expect(reader).toBeDefined()
    const { value } = await reader!.read()
    const text = new TextDecoder().decode(value)
    expect(text).toBe(': ok\n\n')
  })

  it('drains pending Redis events into the stream on timer tick', async () => {
    vi.spyOn(sseHelpers, 'fetchOwnerPendingEvents').mockResolvedValue([
      { type: 'appointment_confirmed', id: 'appt-1' },
    ])

    const req = new NextRequest('http://localhost:3000/api/owner/events')
    const res = await GET(req)
    const reader = res.body!.getReader()

    // Handshake
    await reader.read()

    // Trigger timer tick (3000ms)
    await vi.advanceTimersByTimeAsync(3000)

    const { value } = await reader.read()
    const text = new TextDecoder().decode(value)
    expect(text).toContain('appointment_confirmed')
    expect(text).toContain('appt-1')
  })

  it('handles client abort cleanly without unhandled rejections', async () => {
    const controller = new AbortController()
    const req = new NextRequest('http://localhost:3000/api/owner/events', { signal: controller.signal })
    const res = await GET(req)
    const reader = res.body!.getReader()

    await reader.read()

    // Abort from client side (e.g. page navigation)
    controller.abort()

    await vi.advanceTimersByTimeAsync(3000)
    expect(controller.signal.aborted).toBe(true)
  })
})
