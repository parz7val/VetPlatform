'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { Video, X, Loader2 } from 'lucide-react'
import { useCallSession } from '@/hooks/useCallSession'
import { useWebRTCCall } from '@/hooks/useWebRTCCall'
import { useVideoCall } from '@/contexts/VideoCallContext'
import { CallingOverlay } from './CallingOverlay'
import { WebRTCVideoArea } from './WebRTCVideoArea'
import { WebRTCControlBar } from './WebRTCControlBar'
import { VetEndCallModal } from './VetEndCallModal'

export { VideoStream } from './VideoStream'
export type { VideoStreamProps } from './VideoStream'
export { RatingModal } from './RatingModal'
export type { RatingModalProps } from './RatingModal'
export { CallingOverlay } from './CallingOverlay'
export type { CallingOverlayProps } from './CallingOverlay'
export { WebRTCVideoArea } from './WebRTCVideoArea'
export type { WebRTCVideoAreaProps } from './WebRTCVideoArea'
export { WebRTCControlBar } from './WebRTCControlBar'
export type { WebRTCControlBarProps } from './WebRTCControlBar'
export { VetEndCallModal } from './VetEndCallModal'
export type { VetEndCallModalProps } from './VetEndCallModal'

export interface WebRTCRoomProps {
  appointmentId: string
  petName: string
  dateLabel?: string
  role: 'vet' | 'owner'
  compact?: boolean
  hideHangup?: boolean
  className?: string
  style?: React.CSSProperties
  iceServers?: RTCIceServer[]
  onHangup: () => void
  onComplete?: () => void
  /** Deshabilita la suscripción Realtime interna si el componente padre ya gestiona la sesión */
  disableSessionHook?: boolean
  externalSessionStatus?: 'idle' | 'ringing' | 'active' | 'ended' | 'rejected'
}

export default function WebRTCRoom({
  appointmentId,
  petName,
  dateLabel,
  role,
  compact = false,
  hideHangup = false,
  className,
  style,
  iceServers,
  onHangup,
  onComplete,
  disableSessionHook = false,
  externalSessionStatus,
}: WebRTCRoomProps) {
  const context = useVideoCall()
  const isManagedExternally = Boolean(disableSessionHook || (context?.isOpen && context.appointmentId === appointmentId))

  const internalSession = useCallSession(isManagedExternally ? '__disabled__' : appointmentId)

  const sessionStatus = externalSessionStatus ?? (isManagedExternally && context?.sessionStatus ? (context.sessionStatus as any) : internalSession.sessionStatus)
  const remainingSeconds = internalSession.remainingSeconds
  const timeExpired = internalSession.timeExpired
  const serviceDurationMinutes = internalSession.serviceDurationMinutes
  const ring = internalSession.ring
  const accept = internalSession.accept
  const end = internalSession.end
  const trackPresence = internalSession.trackPresence
  const untrackPresence = internalSession.untrackPresence
  const realtimeStatus = internalSession.realtimeStatus

  const {
    localStream,
    remoteStream,
    connectionState,
    isMicMuted,
    isCamOff,
    error,
    audioDevices,
    videoDevices,
    selectedAudioId,
    selectedVideoId,
    networkQuality,
    muteMic,
    toggleCamera,
    hangUp,
    setAudioDevice,
    setVideoDevice,
    permissionState,
    requestPermissions,
  } = useWebRTCCall(appointmentId, role, iceServers)

  const remoteVideoRef = useRef<HTMLVideoElement>(null)
  const [snapshotFeedback, setSnapshotFeedback] = useState(false)
  const [snapshotFlash, setSnapshotFlash] = useState(false)
  const [showVetEndConfirmModal, setShowVetEndConfirmModal] = useState(false)

  const takeSnapshot = useCallback(() => {
    const video = remoteVideoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9)

    setSnapshotFlash(true)
    setSnapshotFeedback(true)
    setTimeout(() => setSnapshotFlash(false), 250)
    setTimeout(() => setSnapshotFeedback(false), 2500)

    window.dispatchEvent(new CustomEvent('pf:clinical_snapshot', {
      detail: { dataUrl, appointmentId, petName, timestamp: new Date().toISOString() }
    }))
  }, [appointmentId, petName])

  useEffect(() => {
    if (context?.setRemoteStream) {
      context.setRemoteStream(remoteStream)
    }
  }, [remoteStream, context])

  // Track presence and handle signaling state transitions
  useEffect(() => {
    // Si la sesión es gestionada por el padre o por el contexto global, no duplicar presencia ni timbre
    if (isManagedExternally) {
      return
    }

    trackPresence(role)

    const initCallSession = async () => {
      try {
        if (role === 'owner') {
          if (sessionStatus === 'idle') {
            await ring('owner')
          }
        } else {
          if (sessionStatus === 'ringing') {
            await accept()
          } else if (sessionStatus === 'idle') {
            await ring('vet')
            await accept()
          }
        }
      } catch (err: any) {
        console.error('[WebRTCRoom] Error in initCallSession:', err.message)
      }
    }

    initCallSession()

    return () => {
      untrackPresence()
    }
  }, [role, trackPresence, untrackPresence, isManagedExternally, appointmentId, sessionStatus, ring, accept])

  // Salida de sala: Tutor abandona temporalmente sin cortar DB; Vet abre modal
  const handleClose = useCallback(async () => {
    if (role === 'owner') {
      try {
        await hangUp()
      } catch (err: any) {
        console.error('[WebRTCRoom] Error in handleClose:', err.message)
      } finally {
        untrackPresence()
        onHangup()
      }
    } else {
      setShowVetEndConfirmModal(true)
    }
  }, [role, hangUp, untrackPresence, onHangup])

  const confirmVetEndCall = useCallback(async () => {
    setShowVetEndConfirmModal(false)
    try {
      await hangUp()
      await end('vet')
    } catch (err: any) {
      console.error('[WebRTCRoom] Error in confirmVetEndCall:', err.message)
    } finally {
      onHangup()
      if (onComplete) onComplete()
    }
  }, [hangUp, end, onHangup, onComplete])

  const handleCancelCall = useCallback(async () => {
    try {
      await hangUp()
      await end(role)
    } catch (err: any) {
      console.error('[WebRTCRoom] Error in handleCancelCall:', err.message)
    } finally {
      onHangup()
    }
  }, [hangUp, end, role, onHangup])

  const showOverlay = role === 'owner' && (sessionStatus === 'ringing' || sessionStatus === 'rejected')

  return (
    <div
      className={className}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        maxWidth: '100%',
        maxHeight: '100%',
        flex: 1,
        minHeight: 0,
        background: '#0a0a0a',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        ...style,
      }}
    >
      <style>{`
        @keyframes pulse-ring {
          0%, 100% { box-shadow: 0 0 0 0 rgba(99,102,241,.6), 0 0 0 8px rgba(99,102,241,.3); }
          50%       { box-shadow: 0 0 0 12px rgba(99,102,241,.1), 0 0 0 20px rgba(99,102,241,.05); }
        }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>

      {/* Overlay bloqueante cuando el receptor no ha aceptado */}
      {showOverlay && (
        <CallingOverlay
          status={sessionStatus as 'ringing' | 'rejected'}
          onCancel={handleCancelCall}
        />
      )}

      {/* Header (oculto en modo PiP compact o para veterinarios) */}
      {!compact && role !== 'vet' && (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '10px 16px', background: '#1a1a2e', flexShrink: 0,
          borderBottom: '1px solid rgba(255,255,255,.08)',
          position: 'relative', zIndex: 10,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 30, height: 30, borderRadius: 8,
              background: 'linear-gradient(135deg, #6366f1, #818cf8)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Video size={14} color="#fff" strokeWidth={2.5} />
            </div>
            <div>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#fff' }}>
                Consulta virtual · {petName || 'Paciente'}
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
                {dateLabel && <p style={{ margin: 0, fontSize: 11, color: 'rgba(255,255,255,.5)' }}>{dateLabel}</p>}
                <span style={{
                  fontSize: 11, fontWeight: 600,
                  color: (connectionState === 'connected' || connectionState === 'completed') ? '#22c55e' : '#f59e0b',
                }}>
                  {(connectionState === 'connected' || connectionState === 'completed') ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e', display: 'inline-block' }} />
                      Conexión activa ({networkQuality === 'good' ? 'Excelente' : networkQuality === 'poor' ? 'Inestable' : 'Crítica'})
                    </span>
                  ) : (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Loader2 size={10} style={{ animation: 'spin 1.5s linear infinite' }} />
                      {role === 'owner' ? 'Conectando con el veterinario...' : 'Esperando al tutor...'}
                    </span>
                  )}
                </span>
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', position: 'relative', zIndex: 11 }}>
            {!hideHangup && (
              <button onClick={handleClose} title="Cerrar y calificar"
                style={{ width: 32, height: 32, border: 'none', borderRadius: 8, background: 'rgba(255,255,255,.1)', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <X size={16} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* WebRTC Video call interface */}
      <WebRTCVideoArea
        remoteStream={remoteStream}
        localStream={localStream}
        connectionState={connectionState}
        permissionState={permissionState}
        error={error}
        isCamOff={isCamOff}
        compact={compact}
        realtimeStatus={realtimeStatus}
        snapshotFlash={snapshotFlash}
        snapshotFeedback={snapshotFeedback}
        remoteVideoRef={remoteVideoRef}
        onRequestPermissions={requestPermissions}
        onClose={handleClose}
      >
        <WebRTCControlBar
          isMicMuted={isMicMuted}
          isCamOff={isCamOff}
          compact={compact}
          hideHangup={hideHangup}
          role={role}
          remoteStream={remoteStream}
          connectionState={connectionState}
          snapshotFeedback={snapshotFeedback}
          audioDevices={audioDevices}
          videoDevices={videoDevices}
          selectedAudioId={selectedAudioId}
          selectedVideoId={selectedVideoId}
          onMuteMic={muteMic}
          onToggleCamera={toggleCamera}
          onSnapshot={takeSnapshot}
          onSetAudioDevice={setAudioDevice}
          onSetVideoDevice={setVideoDevice}
          onHangup={handleClose}
        />
      </WebRTCVideoArea>

      {/* Modal de Confirmación de Finalización para el Veterinario */}
      {showVetEndConfirmModal && (
        <VetEndCallModal
          timeExpired={timeExpired}
          remainingSeconds={remainingSeconds}
          serviceDurationMinutes={serviceDurationMinutes}
          onCancel={() => setShowVetEndConfirmModal(false)}
          onConfirm={confirmVetEndCall}
        />
      )}
    </div>
  )
}
