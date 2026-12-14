/**
 * Helpers puros para construir una sesión de voz: identificadores aleatorios,
 * grants de LiveKit y parámetros de configuración de sala.
 *
 * No dependen de librerías externas para poder testearse aislados. El módulo
 * `@/lib/livekit/token` consume estos objetos planos y los transforma en los
 * tipos concretos del SDK.
 */

import {
  VOICE_MAX_PARTICIPANTS,
  VOICE_ROOM_DEPARTURE_TIMEOUT_SECONDS,
  VOICE_ROOM_EMPTY_TIMEOUT_SECONDS,
} from './config'

/** Fuente de aleatoriedad segura, compatible Node 22 y runtimes edge/browser. */
const randomHex = (byteLength: number): string => {
  const bytes = new Uint8Array(byteLength)
  globalThis.crypto.getRandomValues(bytes)
  let out = ''
  for (const b of bytes) out += b.toString(16).padStart(2, '0')
  return out
}

/**
 * Nombre de sala aleatorio e impredecible. No incluye información del owner
 * para que no sea adivinable ni enlazable a la identidad.
 */
export const generateRoomName = (): string => `voice_${randomHex(16)}`

/**
 * Identidad de participante aleatoria. Se desliga del user_id real para no
 * filtrar identidades dentro de la sala.
 */
export const generateParticipantIdentity = (): string =>
  `owner_${randomHex(12)}`

/** Identificador de sesión para el control de concurrencia en Redis. */
export const generateSessionId = (): string => randomHex(16)

export interface VoiceVideoGrant {
  room: string
  roomJoin: true
  canPublish: true
  canSubscribe: true
  /** Permite enviar data messages (p. ej. señal de interrupción al agente). */
  canPublishData: true
  /** Restringe la publicación a audio de micrófono (sin cámara ni pantalla). */
  canPublishSources: ['microphone']
  /** El owner no puede actualizar metadatos de otros participantes. */
  canUpdateOwnMetadata: false
}

/**
 * Grant mínimo necesario: unirse a una sala concreta, publicar SOLO audio de
 * micrófono y suscribirse. Principio de mínimo privilegio.
 */
export const buildVideoGrant = (roomName: string): VoiceVideoGrant => ({
  room: roomName,
  roomJoin: true,
  canPublish: true,
  canSubscribe: true,
  canPublishData: true,
  canPublishSources: ['microphone'],
  canUpdateOwnMetadata: false,
})

export interface VoiceRoomConfigParams {
  roomName: string
  agentName: string
  maxParticipants: number
  emptyTimeout: number
  departureTimeout: number
  /** Metadatos serializados (JSON) que recibe el agente al despacharse. */
  agentMetadata: string
}

/**
 * Parámetros para la RoomConfiguration del token: fuerza max 2 participantes,
 * timeouts de sala y el despacho explícito del agente owner-voice-agent.
 */
export const buildRoomConfigParams = ({
  roomName,
  agentName,
  agentMetadata,
}: {
  roomName: string
  agentName: string
  agentMetadata: string
}): VoiceRoomConfigParams => ({
  roomName,
  agentName,
  maxParticipants: VOICE_MAX_PARTICIPANTS,
  emptyTimeout: VOICE_ROOM_EMPTY_TIMEOUT_SECONDS,
  departureTimeout: VOICE_ROOM_DEPARTURE_TIMEOUT_SECONDS,
  agentMetadata,
})

/** Mascota en su versión mínima para conversación: sin ID ni datos clínicos. */
export interface VoiceAgentPet {
  name: string
  species: string
}

export interface VoiceAgentMetadataInput {
  sessionId: string
  locale?: string
  /** Nombre de pila del tutor, para que la asistente lo trate por su nombre. */
  ownerFirstName?: string
  /** Mascotas del tutor, para que sepa a cuál se refiere. */
  pets?: VoiceAgentPet[]
}

/** Tope de mascotas inyectadas; el worker aplica el mismo límite. */
const MAX_AGENT_PETS = 8

/**
 * Construye los metadatos efímeros que recibe el agente al despacharse.
 *
 * El alcance del envío está acotado a propósito, porque este sobre sale del
 * backend hacia el worker y de ahí al proveedor de LLM: nombre de pila (no el
 * completo), y nombre y especie de la mascota. Nunca IDs, historial clínico,
 * tratamientos, fechas ni datos de contacto — la asistente sólo necesita saber
 * a qué animal se refiere el tutor, no su ficha.
 */
export const buildAgentMetadata = ({
  sessionId,
  locale = 'es-ES',
  ownerFirstName,
  pets = [],
}: VoiceAgentMetadataInput): string =>
  JSON.stringify({
    sessionId,
    locale,
    ...(ownerFirstName ? { ownerFirstName } : {}),
    pets: pets.slice(0, MAX_AGENT_PETS).map(({ name, species }) => ({ name, species })),
  })

export const toFirstName = (fullName: string | null | undefined): string | undefined => {
  const first = (fullName ?? '').trim().split(/\s+/)[0]
  return first && first.length > 0 ? first : undefined
}
