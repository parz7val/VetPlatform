export type WebRTCMediaError = 'PERMISSION_DENIED' | 'DEVICE_NOT_FOUND' | 'SYSTEM_DENIED' | null
export type WebRTCPermissionState = 'loading' | 'prompt' | 'granted' | 'denied'
export type WebRTCNetworkQuality = 'good' | 'poor' | 'bad'

export interface WebRTCCallState {
  localStream: MediaStream | null
  remoteStream: MediaStream | null
  connectionState: RTCIceConnectionState | null
  isMicMuted: boolean
  isCamOff: boolean
  error: WebRTCMediaError
  audioDevices: MediaDeviceInfo[]
  videoDevices: MediaDeviceInfo[]
  selectedAudioId: string
  selectedVideoId: string
  networkQuality: WebRTCNetworkQuality
  muteMic: () => void
  toggleCamera: () => void
  hangUp: () => Promise<void>
  setAudioDevice: (deviceId: string) => Promise<void>
  setVideoDevice: (deviceId: string) => Promise<void>
  permissionState: WebRTCPermissionState
  requestPermissions: () => Promise<void>
}

export type WebRTCSignalType =
  | 'join'
  | 'join-ack'
  | 'offer'
  | 'answer'
  | 'candidate'
  | 'ice-restart-request'
  | 'leave'

export interface WebRTCSignalPayload {
  sender: 'vet' | 'owner'
  type: WebRTCSignalType
  sdp?: RTCSessionDescriptionInit
  candidate?: RTCIceCandidateInit
}
