import { NextRequest, NextResponse } from 'next/server'
import { resolveVoiceOwner } from '@/lib/voice/auth'
import { releaseConcurrencySlot } from '@/lib/livekit/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

interface DisconnectBody {
  sessionId?: string
}

/**
 * POST /api/owner/voice/disconnect
 *
 * Libera de forma explícita el slot de concurrencia cuando el owner se
 * desconecta. Es best-effort: el ZSET también se auto-purga por expiración, así
 * que un fallo aquí no deja al owner bloqueado permanentemente.
 */
export async function POST(req: NextRequest) {
  const auth = await resolveVoiceOwner()
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.decision.reason },
      { status: auth.decision.status },
    )
  }

  let body: DisconnectBody = {}
  try {
    body = (await req.json().catch(() => ({}))) as DisconnectBody
  } catch {
    // sin cuerpo → nada que liberar
  }

  if (body.sessionId) {
    await releaseConcurrencySlot(auth.profile.id, body.sessionId)
  }

  return NextResponse.json({ ok: true })
}
