import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '../../internal/jitsi/webhook/route'

vi.mock('@/lib/redis', () => ({
  redis: {
    zrem: vi.fn().mockResolvedValue(1),
  },
}))

import { redis } from '@/lib/redis'

describe.skip('POST /api/internal/jitsi/webhook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.JITSI_WEBHOOK_SECRET = 'super-secret-webhook-key-12345'
  })

  it('rejects when JITSI_WEBHOOK_SECRET is not configured on server', async () => {
    delete process.env.JITSI_WEBHOOK_SECRET
    const req = new NextRequest('http://localhost:3000/api/internal/jitsi/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'muc-room-destroyed', room: 'vetplatform-test123' }),
    })
    const res = await POST(req)
    expect(res.status).toBe(503)
    const json = await res.json()
    expect(json.error).toBe('webhook_secret_not_configured')
  })

  it('rejects unauthorized requests with wrong secret', async () => {
    const req = new NextRequest('http://localhost:3000/api/internal/jitsi/webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer wrong-secret',
      },
      body: JSON.stringify({ event: 'muc-room-destroyed', room: 'vetplatform-test123' }),
    })
    const res = await POST(req)
    expect(res.status).toBe(401)
  })

  it('rejects invalid JSON payloads with 400', async () => {
    const req = new NextRequest('http://localhost:3000/api/internal/jitsi/webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer super-secret-webhook-key-12345',
      },
      body: 'invalid-json{{{',
    })
    const res = await POST(req)
    expect(res.status).toBe(400)
    const json = await res.json()
    expect(json.error).toBe('invalid_json')
  })

  it('rejects payloads missing event or room with 400', async () => {
    const req = new NextRequest('http://localhost:3000/api/internal/jitsi/webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer super-secret-webhook-key-12345',
      },
      body: JSON.stringify({ event: 'muc-room-destroyed' }),
    })
    const res = await POST(req)
    expect(res.status).toBe(400)
    const json = await res.json()
    expect(json.error).toBe('missing_fields')
  })

  it('removes destroyed room from Redis sorted set on muc-room-destroyed', async () => {
    const req = new NextRequest('http://localhost:3000/api/internal/jitsi/webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer super-secret-webhook-key-12345',
      },
      body: JSON.stringify({
        event: 'muc-room-destroyed',
        room: 'vetplatform-room123@conference.meet.example.com',
      }),
    })
    const res = await POST(req)
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.ok).toBe(true)
    expect(redis.zrem).toHaveBeenCalledWith('telemed:local_rooms', 'vetplatform-room123')
  })

  it('accepts x-jitsi-webhook-secret header as alternative auth', async () => {
    const req = new NextRequest('http://localhost:3000/api/internal/jitsi/webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-jitsi-webhook-secret': 'super-secret-webhook-key-12345',
      },
      body: JSON.stringify({
        event: 'muc-room-destroyed',
        room_jid: 'vetplatform-altjid999@conference.meet.example.com',
      }),
    })
    const res = await POST(req)
    expect(res.status).toBe(200)
    expect(redis.zrem).toHaveBeenCalledWith('telemed:local_rooms', 'vetplatform-altjid999')
  })
})
