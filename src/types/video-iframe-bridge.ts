/**
 * Protocolo de Comunicación Bidireccional (PostMessage RPC)
 * entre VetPlatform Platform (Parent Window) y el Motor de Video Embebido (Custom Iframe).
 */

export const VETPLATFORM_BRIDGE_PREFIX = 'VETPLATFORM_VIDEO_'

// ── Comandos: Ventana Padre -> Iframe ──
export type VideoIframeCommandType =
  | 'VETPLATFORM_VIDEO_PING'
  | 'VETPLATFORM_VIDEO_TOGGLE_AUDIO'
  | 'VETPLATFORM_VIDEO_TOGGLE_VIDEO'
  | 'VETPLATFORM_VIDEO_MUTE_AUDIO'
  | 'VETPLATFORM_VIDEO_UNMUTE_AUDIO'
  | 'VETPLATFORM_VIDEO_MUTE_VIDEO'
  | 'VETPLATFORM_VIDEO_UNMUTE_VIDEO'
  | 'VETPLATFORM_VIDEO_SET_COMPACT'
  | 'VETPLATFORM_VIDEO_SWITCH_CAMERA'
  | 'VETPLATFORM_VIDEO_HANGUP'

export interface VideoIframeCommand<T = any> {
  type: VideoIframeCommandType
  payload?: T
  timestamp: number
}

// ── Eventos: Iframe -> Ventana Padre ──
export type VideoIframeEventType =
  | 'VETPLATFORM_VIDEO_READY'
  | 'VETPLATFORM_VIDEO_JOINED'
  | 'VETPLATFORM_VIDEO_PARTICIPANT_JOINED'
  | 'VETPLATFORM_VIDEO_PARTICIPANT_LEFT'
  | 'VETPLATFORM_VIDEO_AUDIO_MUTED'
  | 'VETPLATFORM_VIDEO_AUDIO_UNMUTED'
  | 'VETPLATFORM_VIDEO_VIDEO_MUTED'
  | 'VETPLATFORM_VIDEO_VIDEO_UNMUTED'
  | 'VETPLATFORM_VIDEO_AUDIO_LEVEL'
  | 'VETPLATFORM_VIDEO_TRANSCRIPT'
  | 'VETPLATFORM_VIDEO_HANGUP_EVENT'
  | 'VETPLATFORM_VIDEO_ERROR'

export interface VideoIframeEvent<T = any> {
  type: VideoIframeEventType
  payload?: T
  timestamp: number
}

export interface VideoIframeParticipant {
  id: string
  displayName: string
  role: 'vet' | 'owner'
  audioMuted: boolean
  videoMuted: boolean
  isLocal: boolean
}

export interface VideoIframeState {
  isReady: boolean
  isConnected: boolean
  isAudioMuted: boolean
  isVideoMuted: boolean
  isCompact: boolean
  participants: VideoIframeParticipant[]
  error: string | null
}
