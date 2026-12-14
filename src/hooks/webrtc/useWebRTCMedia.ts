import { useState, useEffect, useRef, useCallback } from 'react'
import type { WebRTCMediaError, WebRTCPermissionState } from './types'

export function useWebRTCMedia() {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null)
  const [isMicMuted, setIsMicMuted] = useState(false)
  const [isCamOff, setIsCamOff] = useState(false)
  const [error, setError] = useState<WebRTCMediaError>(null)
  const [permissionState, setPermissionState] = useState<WebRTCPermissionState>('loading')

  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([])
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([])
  const [selectedAudioId, setSelectedAudioId] = useState<string>('')
  const [selectedVideoId, setSelectedVideoId] = useState<string>('')

  const localStreamRef = useRef<MediaStream | null>(null)

  // Obtener dispositivos de medios disponibles
  const updateDevicesList = useCallback(async () => {
    try {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
        return
      }
      const devices = await navigator.mediaDevices.enumerateDevices()
      setAudioDevices(devices.filter((d) => d.kind === 'audioinput'))
      setVideoDevices(devices.filter((d) => d.kind === 'videoinput'))
    } catch (e) {
      console.error('Error listing media devices:', e)
    }
  }, [])

  useEffect(() => {
    if (typeof window !== 'undefined' && navigator.mediaDevices) {
      navigator.mediaDevices.addEventListener('devicechange', updateDevicesList)
    }
    return () => {
      if (typeof window !== 'undefined' && navigator.mediaDevices) {
        navigator.mediaDevices.removeEventListener('devicechange', updateDevicesList)
      }
    }
  }, [updateDevicesList])

  // Detener pistas locales activas
  const stopMedia = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop()
        } catch {}
      })
      localStreamRef.current = null
      setLocalStream(null)
    }
  }, [])

  // Manejo unificado de errores de permisos y hardware
  const handleMediaError = useCallback((err: unknown) => {
    let mappedError: WebRTCMediaError = 'SYSTEM_DENIED'
    const errorObj = err as { name?: string } | null | undefined
    if (errorObj?.name === 'NotAllowedError' || errorObj?.name === 'PermissionDeniedError') {
      mappedError = 'PERMISSION_DENIED'
    } else if (errorObj?.name === 'NotFoundError' || errorObj?.name === 'DevicesNotFoundError') {
      mappedError = 'DEVICE_NOT_FOUND'
    }
    setError(mappedError)
    setPermissionState('denied')
  }, [])

  // Adquirir stream con soporte de fallback
  const acquireMediaStream = useCallback(
    async (role: 'vet' | 'owner', forceRequest: boolean = false): Promise<MediaStream | null> => {
      setError(null)
      setPermissionState('loading')

      let stream = localStreamRef.current
      const hasLiveTracks = Boolean(
        stream &&
          stream.getTracks().length > 0 &&
          stream.getTracks().some((t) => t.readyState === 'live')
      )

      if (!hasLiveTracks || forceRequest) {
        if (stream) {
          try {
            stream.getTracks().forEach((t) => t.stop())
          } catch {}
        }

        if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
          const envErr = new Error('MediaDevices not supported in this environment')
          handleMediaError(envErr)
          throw envErr
        }

        const devices =
          (await navigator.mediaDevices?.enumerateDevices().catch(() => [])) || []
        const hasVideo = devices.length === 0 || devices.some((d) => d.kind === 'videoinput')
        const hasAudio = devices.length === 0 || devices.some((d) => d.kind === 'audioinput')

        let acquiredStream: MediaStream | null = null
        try {
          acquiredStream = await navigator.mediaDevices.getUserMedia({
            video: hasVideo
              ? {
                  width: { ideal: 640 },
                  height: { ideal: 480 },
                  frameRate: { ideal: 24 },
                  facingMode: 'user',
                }
              : false,
            audio: hasAudio || true,
          })
        } catch (mediaErr: any) {
          console.warn('[WebRTC] Primary getUserMedia failed, attempting audio fallback:', mediaErr?.message)
          try {
            acquiredStream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true })
          } catch (audioErr: any) {
            console.error('[WebRTC] Media acquisition failed completely:', audioErr)
            handleMediaError(audioErr)
            throw audioErr
          }
        }

        stream = acquiredStream
        localStreamRef.current = stream
        setLocalStream(stream)
        setPermissionState('granted')
        console.warn(
          `[WebRTC] [${role}] Stream acquired:`,
          stream?.getTracks().map((t) => `${t.kind}:${t.readyState}`)
        )
      }

      if (stream) {
        const audioTrack = stream.getAudioTracks()[0]
        const videoTrack = stream.getVideoTracks()[0]
        if (audioTrack) setSelectedAudioId(audioTrack.getSettings().deviceId || 'default')
        if (videoTrack) setSelectedVideoId(videoTrack.getSettings().deviceId || 'default')
      }

      await updateDevicesList()
      return stream
    },
    [updateDevicesList, handleMediaError]
  )

  // Mutear / desmutear micrófono local
  const muteMic = useCallback(() => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0]
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled
        setIsMicMuted(!audioTrack.enabled)
      }
    }
  }, [])

  // Apagar / encender cámara local
  const toggleCamera = useCallback(() => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0]
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled
        setIsCamOff(!videoTrack.enabled)
      }
    }
  }, [])

  // Cambiar dispositivo de video en caliente
  const setVideoDevice = useCallback(
    async (deviceId: string, peerConnection: RTCPeerConnection | null) => {
      if (!localStreamRef.current) return
      try {
        const newStream = await navigator.mediaDevices.getUserMedia({
          video: {
            deviceId: { exact: deviceId },
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: 24 },
          },
        })
        const newTrack = newStream.getVideoTracks()[0]
        if (!newTrack) return

        const oldTrack = localStreamRef.current.getVideoTracks()[0]
        if (oldTrack) oldTrack.stop()

        newTrack.enabled = !isCamOff

        if (oldTrack) localStreamRef.current.removeTrack(oldTrack)
        localStreamRef.current.addTrack(newTrack)

        setLocalStream(new MediaStream(localStreamRef.current.getTracks()))

        if (peerConnection) {
          const sender = peerConnection.getSenders().find((s) => s.track?.kind === 'video')
          if (sender) {
            await sender.replaceTrack(newTrack)
          }
        }
        setSelectedVideoId(deviceId)
      } catch (e) {
        console.error('Error changing video device:', e)
      }
    },
    [isCamOff]
  )

  // Cambiar dispositivo de audio en caliente
  const setAudioDevice = useCallback(
    async (deviceId: string, peerConnection: RTCPeerConnection | null) => {
      if (!localStreamRef.current) return
      try {
        const newStream = await navigator.mediaDevices.getUserMedia({
          audio: { deviceId: { exact: deviceId } },
        })
        const newTrack = newStream.getAudioTracks()[0]
        if (!newTrack) return

        const oldTrack = localStreamRef.current.getAudioTracks()[0]
        if (oldTrack) oldTrack.stop()

        newTrack.enabled = !isMicMuted

        if (oldTrack) localStreamRef.current.removeTrack(oldTrack)
        localStreamRef.current.addTrack(newTrack)

        setLocalStream(new MediaStream(localStreamRef.current.getTracks()))

        if (peerConnection) {
          const sender = peerConnection.getSenders().find((s) => s.track?.kind === 'audio')
          if (sender) {
            await sender.replaceTrack(newTrack)
          }
        }
        setSelectedAudioId(deviceId)
      } catch (e) {
        console.error('Error changing audio device:', e)
      }
    },
    [isMicMuted]
  )

  return {
    localStream,
    localStreamRef,
    isMicMuted,
    isCamOff,
    error,
    setError,
    permissionState,
    setPermissionState,
    audioDevices,
    videoDevices,
    selectedAudioId,
    selectedVideoId,
    muteMic,
    toggleCamera,
    setVideoDevice,
    setAudioDevice,
    stopMedia,
    acquireMediaStream,
    handleMediaError,
  }
}
