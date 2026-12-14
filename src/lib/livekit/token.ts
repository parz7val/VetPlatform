/**
 * Emisión de JWT de LiveKit para el asistente de voz del owner.
 *
 * - TTL corto (2-5 min).
 * - Grant restringido a UNA sala concreta, audio de micrófono, subscribe.
 * - RoomConfiguration con max 2 participantes, timeouts y despacho EXPLÍCITO
 *   del agente `owner-voice-agent`.
 *
 * Los secretos (LIVEKIT_API_KEY/SECRET) sólo se usan aquí, en el servidor.
 */

import {
  AccessToken,
  RoomAgentDispatch,
  RoomConfiguration,
  TrackSource,
} from 'livekit-server-sdk'
import type { VideoGrant } from 'livekit-server-sdk'

/** Mapa de nombres de fuente (planos, agnósticos del SDK) al enum real que espera el JWT. */
const TRACK_SOURCE_BY_NAME: Record<string, TrackSource> = {
  microphone: TrackSource.MICROPHONE,
}
import { getVoiceServerEnv } from '@/lib/voice/config'
import {
  buildRoomConfigParams,
  buildVideoGrant,
} from '@/lib/voice/session'

export interface MintVoiceTokenInput {
  roomName: string
  identity: string
  /** Nombre visible del participante (no PII sensible). */
  displayName?: string
  ttlSeconds: number
  agentName: string
  agentMetadata: string
}

export interface MintedVoiceToken {
  token: string
  url: string
  roomName: string
  identity: string
  expiresAtMs: number
}

/**
 * Construye y firma el token de acceso a LiveKit con despacho de agente.
 */
export const mintVoiceToken = async ({
  roomName,
  identity,
  displayName,
  ttlSeconds,
  agentName,
  agentMetadata,
}: MintVoiceTokenInput): Promise<MintedVoiceToken> => {
  const { livekitUrl, livekitApiKey, livekitApiSecret } = getVoiceServerEnv()

  const at = new AccessToken(livekitApiKey, livekitApiSecret, {
    identity,
    name: displayName,
    // El SDK acepta segundos numéricos o string tipo "5m".
    ttl: ttlSeconds,
  })

  // `buildVideoGrant` es agnóstico del SDK (nombres de fuente como strings)
  // para poder testearse aislado; acá, en el límite con el SDK, se convierten
  // al enum TrackSource real que espera el AccessToken.
  const grant = buildVideoGrant(roomName)
  const { canPublishSources, ...restOfGrant } = grant
  at.addGrant({
    ...restOfGrant,
    canPublishSources: canPublishSources.map((name) => TRACK_SOURCE_BY_NAME[name]),
  } as VideoGrant)

  const roomConfigParams = buildRoomConfigParams({
    roomName,
    agentName,
    agentMetadata,
  })

  at.roomConfig = new RoomConfiguration({
    name: roomConfigParams.roomName,
    maxParticipants: roomConfigParams.maxParticipants,
    emptyTimeout: roomConfigParams.emptyTimeout,
    departureTimeout: roomConfigParams.departureTimeout,
    agents: [
      new RoomAgentDispatch({
        agentName: roomConfigParams.agentName,
        metadata: roomConfigParams.agentMetadata,
      }),
    ],
  })

  const token = await at.toJwt()

  return {
    token,
    url: livekitUrl,
    roomName,
    identity,
    expiresAtMs: Date.now() + ttlSeconds * 1000,
  }
}
