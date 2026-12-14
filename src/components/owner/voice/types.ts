/** Tipos compartidos de la UI del asistente de voz del owner. */

export interface VoiceConnectionDetails {
  token: string
  url: string
  roomName: string
  identity: string
  sessionId: string
  expiresAtMs: number
}

/** Fuente de conocimiento transitoria emitida por el agente vía data message. */
export interface VoiceSource {
  id: string
  title: string | null
  source: string | null
}

/** Estado de alto nivel para la UI de conexión (independiente del agente). */
export type VoiceConnectionState =
  | 'idle'
  | 'consent'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error'

