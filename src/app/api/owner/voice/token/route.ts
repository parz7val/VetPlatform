import { NextResponse } from 'next/server'
import { resolveVoiceOwner } from '@/lib/voice/auth'
import { resolveTokenTtlSeconds } from '@/lib/voice/policy'
import {
  buildAgentMetadata,
  generateParticipantIdentity,
  generateRoomName,
  generateSessionId,
  toFirstName,
} from '@/lib/voice/session'
import { loadOwnerVoicePets } from '@/lib/voice/pets'
import {
  VOICE_AGENT_NAME,
  getPublicLivekitUrl,
  getVoiceSessionMaxSeconds,
} from '@/lib/voice/config'
import { mintVoiceToken } from '@/lib/livekit/token'
import {
  acquireConcurrencySlot,
  checkVoiceRateLimit,
  releaseConcurrencySlot,
} from '@/lib/livekit/rate-limit'

// El SDK de LiveKit y Redis requieren runtime Node.js (no edge).
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * POST /api/owner/voice/token
 *
 * Flujo:
 *  1. Autenticación pet_owner + feature flag (fail-closed).
 *  2. Rate limit por owner (fail-closed en Redis).
 *  3. Slot de concurrencia (1 por owner, límite global) (fail-closed).
 *  4. Sala e identidad aleatorias.
 *  5. JWT LiveKit corto (2-5 min) con despacho explícito owner-voice-agent.
 *
 * No persiste audio, transcript ni mensajes.
 */
export async function POST() {
  const auth = await resolveVoiceOwner()
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.decision.reason },
      { status: auth.decision.status },
    )
  }

  const ownerId = auth.profile.id

  const rate = await checkVoiceRateLimit(ownerId)
  if (rate.blocked) {
    const status = rate.reason === 'unavailable' ? 503 : 429
    return NextResponse.json(
      { error: 'rate_limited', detail: rate.reason },
      { status },
    )
  }

  const ttlSeconds = resolveTokenTtlSeconds(
    Number(process.env.VOICE_TOKEN_TTL_SECONDS),
  )
  const sessionId = generateSessionId()

  // El slot cubre la duración máxima real, no solo el breve TTL de unión.
  const slot = await acquireConcurrencySlot(
    ownerId,
    sessionId,
    getVoiceSessionMaxSeconds() + 30,
  )
  if (!slot.acquired) {
    const status = slot.reason === 'unavailable' ? 503 : 429
    return NextResponse.json(
      { error: 'concurrency_limited', detail: slot.reason },
      { status },
    )
  }

  try {
    const roomName = generateRoomName()
    const identity = generateParticipantIdentity()

    // Contexto mínimo para que la recepcionista sepa con quién habla y de qué
    // mascota. Fail-soft: si la carga falla, la sesión arranca sin
    // personalizar en vez de romperse.
    const pets = await loadOwnerVoicePets(ownerId)
    const ownerFirstName = toFirstName(auth.profile.full_name)

    const agentMetadata = buildAgentMetadata({
      sessionId,
      ...(ownerFirstName ? { ownerFirstName } : {}),
      pets,
    })

    const minted = await mintVoiceToken({
      roomName,
      identity,
      displayName: 'owner',
      ttlSeconds,
      agentName: VOICE_AGENT_NAME,
      agentMetadata,
    })

    return NextResponse.json({
      token: minted.token,
      url: minted.url || getPublicLivekitUrl(),
      roomName: minted.roomName,
      identity: minted.identity,
      sessionId,
      expiresAtMs: minted.expiresAtMs,
    })
  } catch (err) {
    // Si falla la emisión, liberamos el slot para no bloquear al owner.
    await releaseConcurrencySlot(ownerId, sessionId)
    // Sólo el mensaje: el error del SDK puede venir con la RoomConfiguration
    // adjunta, y ésta ya lleva el nombre del tutor y los de sus mascotas.
    console.error(
      '[voice/token] error emitiendo token:',
      err instanceof Error ? err.message : 'error desconocido',
      { sessionId },
    )
    return NextResponse.json(
      { error: 'token_error' },
      { status: 500 },
    )
  }
}
