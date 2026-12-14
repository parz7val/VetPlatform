export type VideoProvider = 'webrtc' | 'jitsi';

export interface VideoToken {
  provider: VideoProvider;
  // WebRTC
  iceServers?: RTCIceServer[];
  // Jitsi
  jitsiServerUrl?: string;
  roomName?: string;
  jwt?: string;
}

/** Deterministic room name for a given appointment ID. */
export function getRoomNameFor(appointmentId: string): string {
  return `vetplatform-${appointmentId.replace(/-/g, '').slice(0, 16)}`
}
