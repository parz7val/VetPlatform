import { NextRequest, NextResponse } from 'next/server'
import { redis } from '@/lib/redis'
import crypto from 'crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Prosody events we care about
type ProsodyEvent = 'muc-room-created' | 'muc-room-destroyed' | string

interface ProsodyWebhookBody {
  event?: ProsodyEvent
  // Prosody sends the full room JID: e.g. "vetplatform-abc123@conference.meet.example.com"
  // or just the local part depending on mod_event_webhook version.
  room?: string
  room_jid?: string
}

function extractRoomSlug(raw: string | undefined): string | null {
  if (!raw) return null
  // Strip "@conference.*" suffix if present, then take the local part
  const local = raw.split('@')[0]
  return local || null
}

/**
 * POST /api/internal/jitsi/webhook
 *
 * Consumed by Jitsi Prosody (mod_event_webhook). Keeps the sorted-set
 * telemed:local_rooms accurate so the auto-routing threshold is real-time
 * rather than TTL-based.
 *
 * Configure in Prosody:
 *   Component "conference.meet.example.com" "muc"
 *     modules_enabled = { "event_webhook" }
 *     event_webhook_url = "https://vetplatform.example.com/api/internal/jitsi/webhook"
 *     event_webhook_secret = "<JITSI_WEBHOOK_SECRET>"
 *
 * Authorization: Bearer <JITSI_WEBHOOK_SECRET>
 * Content-Type:  application/json
 */

function safeCompare(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length === 0 || bufB.length === 0 || bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

export async function POST(req: NextRequest) {
  const secret = process.env.JITSI_WEBHOOK_SECRET
  if (!secret) {
    // Webhook no configurado en este despliegue — rechazar por seguridad fail-closed
    return NextResponse.json({ error: 'webhook_secret_not_configured' }, { status: 503 })
  }

  const provided =
    req.headers.get('authorization')?.startsWith('Bearer ')
      ? req.headers.get('authorization')!.slice('Bearer '.length)
      : req.headers.get('x-jitsi-webhook-secret')

  if (!provided || !safeCompare(provided, secret)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  let body: ProsodyWebhookBody
  try {
    body = (await req.json().catch(() => ({}))) as ProsodyWebhookBody
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }

  const event = body.event
  const roomSlug = extractRoomSlug(body.room ?? body.room_jid)

  if (!event || !roomSlug) {
    return NextResponse.json({ error: 'missing_fields' }, { status: 400 })
  }

  if (event === 'muc-room-destroyed') {
    // Immediate removal — no need to wait for the 3h TTL
    await redis.zrem('telemed:local_rooms', roomSlug)
    console.log(`[jitsi/webhook] Room destroyed, removed from sorted-set: ${roomSlug}`)
  }
  // muc-room-created is a no-op: the token endpoint already adds the entry via ZADD.
  // We only need to handle destruction here.

  return NextResponse.json({ ok: true })
}
