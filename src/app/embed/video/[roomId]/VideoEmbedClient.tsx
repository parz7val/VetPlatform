'use client'

import React, { useEffect, useRef, useState, useCallback } from 'react'
import { Mic, MicOff, Video, VideoOff, PhoneOff, AlertCircle, RefreshCw, Shield } from 'lucide-react'
import {
  sendEventToParent,
  isVetPlatformBridgeMessage,
} from '@/lib/video-bridge/postMessageBridge'
import {
  VideoIframeCommand,
  VideoIframeParticipant,
} from '@/types/video-iframe-bridge'

interface VideoEmbedClientProps {
  roomId: string
  role: 'vet' | 'owner'
  userDisplayName?: string
  petName?: string
  jwt?: string
  compact?: boolean
}

export default function VideoEmbedClient({
  roomId,
  role,
  userDisplayName = 'Usuario VetPlatform',
  petName = 'Mascota',
  compact: initialCompact = false,
}: VideoEmbedClientProps) {
  const [isAudioMuted, setIsAudioMuted] = useState(false)
  const [isVideoMuted, setIsVideoMuted] = useState(false)
  const [isCompact, setIsCompact] = useState(initialCompact)
  const [isConnected, setIsConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const localVideoRef = useRef<HTMLVideoElement>(null)
  const localStreamRef = useRef<MediaStream | null>(null)

  // Inicializar media local
  const initLocalMedia = useCallback(async () => {
    try {
      setError(null)
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user',
        },
      })
      localStreamRef.current = stream
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream
      }

      setIsConnected(true)
      const localParticipant: VideoIframeParticipant = {
        id: `local-${role}`,
        displayName: userDisplayName,
        role,
        audioMuted: false,
        videoMuted: false,
        isLocal: true,
      }

      // Notificar al padre que el iframe está conectado y listo
      sendEventToParent('VETPLATFORM_VIDEO_READY', { roomId, role })
      sendEventToParent('VETPLATFORM_VIDEO_JOINED', { participant: localParticipant })
    } catch (err: any) {
      const errMsg = err.name === 'NotAllowedError'
        ? 'Permiso de cámara o micrófono denegado'
        : 'Error al acceder a dispositivos multimedia'
      setError(errMsg)
      sendEventToParent('VETPLATFORM_VIDEO_ERROR', { error: errMsg })
    }
  }, [roomId, role, userDisplayName])

  useEffect(() => {
    initLocalMedia()
    return () => {
      localStreamRef.current?.getTracks().forEach(track => track.stop())
    }
  }, [initLocalMedia])

  // Toggle audio
  const toggleAudio = useCallback(() => {
    if (localStreamRef.current) {
      const audioTracks = localStreamRef.current.getAudioTracks()
      const nextMuted = !isAudioMuted
      audioTracks.forEach(track => {
        track.enabled = !nextMuted
      })
      setIsAudioMuted(nextMuted)
      sendEventToParent(nextMuted ? 'VETPLATFORM_VIDEO_AUDIO_MUTED' : 'VETPLATFORM_VIDEO_AUDIO_UNMUTED', { role })
    }
  }, [isAudioMuted, role])

  // Toggle video
  const toggleVideo = useCallback(() => {
    if (localStreamRef.current) {
      const videoTracks = localStreamRef.current.getVideoTracks()
      const nextMuted = !isVideoMuted
      videoTracks.forEach(track => {
        track.enabled = !nextMuted
      })
      setIsVideoMuted(nextMuted)
      sendEventToParent(nextMuted ? 'VETPLATFORM_VIDEO_VIDEO_MUTED' : 'VETPLATFORM_VIDEO_VIDEO_UNMUTED', { role })
    }
  }, [isVideoMuted, role])

  // Hangup
  const handleHangup = useCallback(() => {
    localStreamRef.current?.getTracks().forEach(track => track.stop())
    sendEventToParent('VETPLATFORM_VIDEO_HANGUP_EVENT', { roomId, role })
  }, [roomId, role])

  // Listener para comandos PostMessage desde la ventana padre
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isVetPlatformBridgeMessage(event.data)) return
      const cmd = event.data as VideoIframeCommand

      switch (cmd.type) {
        case 'VETPLATFORM_VIDEO_TOGGLE_AUDIO':
          toggleAudio()
          break
        case 'VETPLATFORM_VIDEO_TOGGLE_VIDEO':
          toggleVideo()
          break
        case 'VETPLATFORM_VIDEO_MUTE_AUDIO':
          if (!isAudioMuted) toggleAudio()
          break
        case 'VETPLATFORM_VIDEO_UNMUTE_AUDIO':
          if (isAudioMuted) toggleAudio()
          break
        case 'VETPLATFORM_VIDEO_MUTE_VIDEO':
          if (!isVideoMuted) toggleVideo()
          break
        case 'VETPLATFORM_VIDEO_UNMUTE_VIDEO':
          if (isVideoMuted) toggleVideo()
          break
        case 'VETPLATFORM_VIDEO_SET_COMPACT':
          setIsCompact(!!cmd.payload?.compact)
          break
        case 'VETPLATFORM_VIDEO_HANGUP':
          handleHangup()
          break
        default:
          break
      }
    }

    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [toggleAudio, toggleVideo, handleHangup, isAudioMuted, isVideoMuted])

  if (error) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-slate-950 p-4 text-white">
        <AlertCircle className="h-12 w-12 text-rose-500 mb-3" />
        <h2 className="text-lg font-bold mb-1">Acceso a Multimedia</h2>
        <p className="text-sm text-slate-400 text-center max-w-sm mb-4">{error}</p>
        <button
          onClick={initLocalMedia}
          className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold hover:bg-indigo-500 transition-colors"
        >
          <RefreshCw className="h-4 w-4" /> Reintentar Conexión
        </button>
      </div>
    )
  }

  return (
    <div className={`relative flex h-screen w-screen flex-col bg-slate-950 overflow-hidden select-none ${isCompact ? 'p-0' : 'p-2'}`}>
      {/* Video Viewport */}
      <div className="relative flex-1 w-full h-full rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 flex items-center justify-center">
        <video
          ref={localVideoRef}
          autoPlay
          playsInline
          muted
          className={`h-full w-full object-cover transition-opacity duration-300 ${isVideoMuted ? 'opacity-0' : 'opacity-100'}`}
        />

        {isVideoMuted && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900 text-slate-400">
            <div className="h-20 w-20 rounded-full bg-slate-800 flex items-center justify-center border border-slate-700 shadow-inner mb-2">
              <VideoOff className="h-8 w-8 text-slate-500" />
            </div>
            <p className="text-sm font-medium">{userDisplayName}</p>
            <span className="text-xs text-slate-500">Cámara desactivada</span>
          </div>
        )}

        {/* Room Header Overlay */}
        {!isCompact && (
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
            <div className="flex items-center gap-2 rounded-full bg-black/40 backdrop-blur-md px-3 py-1.5 border border-white/10 text-white text-xs">
              <span className={`h-2 w-2 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
              <span className="font-semibold">{petName}</span>
              <span className="text-slate-400">|</span>
              <span className="capitalize text-slate-300">{role === 'vet' ? 'Veterinario' : 'Tutor'}</span>
            </div>

            <div className="flex items-center gap-1.5 rounded-full bg-black/40 backdrop-blur-md px-2.5 py-1.5 border border-white/10 text-emerald-400 text-xs">
              <Shield className="h-3.5 w-3.5" />
              <span className="font-medium text-[11px]">Cifrado E2EE</span>
            </div>
          </div>
        )}

        {/* Bottom Floating Toolbar */}
        {!isCompact && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3 rounded-2xl bg-black/60 backdrop-blur-xl px-4 py-2.5 border border-white/10 shadow-2xl">
            <button
              onClick={toggleAudio}
              className={`flex h-11 w-11 items-center justify-center rounded-xl transition-all ${
                isAudioMuted
                  ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40 hover:bg-rose-500/30'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
              title={isAudioMuted ? 'Activar micrófono' : 'Silenciar micrófono'}
            >
              {isAudioMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>

            <button
              onClick={toggleVideo}
              className={`flex h-11 w-11 items-center justify-center rounded-xl transition-all ${
                isVideoMuted
                  ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40 hover:bg-rose-500/30'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
              title={isVideoMuted ? 'Encender cámara' : 'Apagar cámara'}
            >
              {isVideoMuted ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
            </button>

            <div className="h-6 w-px bg-white/10 mx-1" />

            <button
              onClick={handleHangup}
              className="flex h-11 px-4 items-center justify-center gap-2 rounded-xl bg-rose-600 text-white font-semibold hover:bg-rose-500 transition-colors shadow-lg shadow-rose-600/30"
              title="Finalizar consulta"
            >
              <PhoneOff className="h-5 w-5" />
              <span className="text-xs font-bold">Colgar</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
