'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useCallSession } from '@/hooks/useCallSession'
import { useVideoCall } from '@/contexts/VideoCallContext'
import AiSummaryModal from './AiSummaryModal'
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition'
import { useDraggablePipWindow } from './room/useDraggablePipWindow'
import { VideoEntryButton } from './room/VideoEntryButton'
import { LocalCallOverlay } from './room/LocalCallOverlay'

interface VideoRoomProps {
  appointmentId: string
  petName: string
  dateLabel: string
  role?: 'vet' | 'owner'
  variant?: 'default' | 'compact' | 'fullWidthPrimary'
  userDisplayName?: string
  appointmentTitle?: string
  isVideo?: boolean
  onHangup?: () => void
  onComplete?: () => void
}

export default function VideoRoom({
  appointmentId,
  petName,
  dateLabel,
  role = 'owner',
  variant = 'default',
  userDisplayName,
  appointmentTitle,
  isVideo,
  onHangup,
  onComplete,
}: VideoRoomProps) {
  const context = useVideoCall()
  const hasContext = !!context && role === 'vet'

  const [open, setOpen] = useState(false)
  const [showAiSummary, setShowAiSummary] = useState(false)
  const [tokenData, setTokenData] = useState<any>(null)
  const [tokenLoading, setTokenLoading] = useState(false)
  const [tokenError, setTokenError] = useState<string | null>(null)
  const [callTranscript, setCallTranscript] = useState<string>('')
  const [jitsiApi, setJitsiApi] = useState<any>(null)

  const pip = useDraggablePipWindow(open)

  const {
    trackPresence: localTrackPresence,
    untrackPresence: localUntrackPresence,
    sessionStatus: localSessionStatus,
    ring: localRing,
    accept: localAccept,
    end: localEnd,
    vetInRoom: localVetInRoom,
    ownerInRoom: localOwnerInRoom,
  } = useCallSession(hasContext ? '__disabled__' : appointmentId)

  const isCallOpen = hasContext ? context.isOpen : open
  const isLoading = hasContext ? context.tokenLoading : tokenLoading

  const ownerSpeech = useSpeechRecognition({
    appointmentId,
    role: 'owner',
    enabled: role === 'owner' && isCallOpen,
  })

  const vetInRoom = hasContext ? context.vetInRoom : localVetInRoom
  const ownerInRoom = hasContext ? context.ownerInRoom : localOwnerInRoom
  const isButtonActive = role === 'owner' ? vetInRoom : ownerInRoom

  useEffect(() => {
    if (hasContext && isCallOpen && appointmentId) {
      context.setTriggerSentinelId(`video-sentinel-${appointmentId}`)
      return () => { context.setTriggerSentinelId(null) }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasContext, isCallOpen, appointmentId])

  useEffect(() => {
    if (hasContext || !open) return
    localTrackPresence(role)
    return () => { localUntrackPresence() }
  }, [hasContext, open, role, localTrackPresence, localUntrackPresence])

  const hasRungRef = useRef(false)
  useEffect(() => {
    if (!open) hasRungRef.current = false
  }, [open])

  useEffect(() => {
    if (hasContext || !open || hasRungRef.current) return
    const initCallSession = async () => {
      if (role === 'owner') {
        if (localSessionStatus !== 'idle') return
        hasRungRef.current = true
        try {
          await localRing('owner')
        } catch (err: unknown) {
          console.warn('[VideoRoom] owner ring signaling warning (non-fatal):', err)
        }
      } else if (role === 'vet') {
        hasRungRef.current = true
        try {
          if (localSessionStatus === 'idle') {
            await localRing('vet')
            await localAccept()
          } else if (localSessionStatus === 'ringing') {
            await localAccept()
          }
        } catch (err: unknown) {
          console.warn('[VideoRoom] vet ring/accept signal error (non-fatal):', err)
        }
      }
    }
    initCallSession()
  }, [hasContext, open, role, localSessionStatus, localRing, localAccept])

  const handleOpenLocal = async () => {
    if (isVideo === false) {
      setTokenData(null)
      setTokenError(null)
      setOpen(true)
      return
    }
    setTokenLoading(true)
    setTokenError(null)
    try {
      const res = await fetch(`/api/video/token?appointmentId=${appointmentId}`)
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        const msg = errData.error || `Error ${res.status} al obtener token`
        if (res.status === 400) console.warn('[VideoRoom] Video token rejected (business rule):', msg)
        else console.error('[VideoRoom] Error fetching video token:', msg)
        setTokenError(msg)
        setOpen(true)
        return
      }
      const data = await res.json()
      setTokenData(data)
      setOpen(true)
    } catch (err) {
      console.error('[VideoRoom] Error fetching video token:', err)
      setTokenError(err instanceof Error ? err.message : 'Error de conexión al iniciar la llamada')
      setOpen(true)
    } finally {
      setTokenLoading(false)
    }
  }

  const handleHangupCallLocal = useCallback(async (transcript?: string) => {
    if (!open) return
    try {
      await localEnd(role)
    } catch (err) {
      console.warn('[VideoRoom] localEnd warning:', err)
    }
    if (onHangup) onHangup()

    if (transcript && role === 'vet') {
      setCallTranscript(transcript)
      setShowAiSummary(true)
    } else {
      setOpen(false)
      setJitsiApi(null)
    }
  }, [open, role, localEnd, onHangup])

  const handleAction = async () => {
    if (hasContext) {
      if (context.isOpen) {
        await context.closeCall()
        if (onHangup) onHangup()
      } else {
        await context.openCall(appointmentId, role, petName, dateLabel, { isVideo })
      }
    } else if (open) {
      await handleHangupCallLocal()
    } else {
      await handleOpenLocal()
    }
  }

  const isCompact = variant === 'compact'

  return (
    <>
      <style>{`
        @keyframes pulse-green-btn {
          0%, 100% { box-shadow: 0 0 0 3px rgba(34,197,94,.4); }
          50%       { box-shadow: 0 0 0 6px rgba(34,197,94,.1); }
        }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>

      <VideoEntryButton
        role={role}
        variant={variant}
        isCallOpen={isCallOpen}
        isLoading={isLoading}
        isButtonActive={isButtonActive}
        onAction={handleAction}
      />

      {hasContext && context.isOpen && (
        <div
          id={`video-sentinel-${appointmentId}`}
          style={{
            width: '100%',
            height: isCompact ? 'min(240px, 32vh)' : 'min(280px, 40vh)',
            maxHeight: 300,
            borderRadius: '16px',
            overflow: 'hidden',
            marginTop: isCompact ? 8 : 16,
            background: '#0b0f19',
            border: '1.5px dashed rgba(99,102,241,0.2)',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            position: 'relative', boxSizing: 'border-box', maxWidth: '100%',
          }}
        >
          {context.isPiP && (
            <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.6)', padding: 20 }}>
              <p style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>Llamada activa en miniatura</p>
              <p style={{ margin: '4px 0 0', fontSize: 12, color: 'rgba(255,255,255,0.4)' }}>
                Haz clic en este recuadro para restaurar el video a pantalla completa
              </p>
            </div>
          )}
        </div>
      )}

      {!hasContext && open && (
        <LocalCallOverlay
          appointmentId={appointmentId}
          petName={petName}
          dateLabel={dateLabel}
          role={role}
          userDisplayName={userDisplayName}
          appointmentTitle={appointmentTitle}
          isVideo={isVideo}
          tokenError={tokenError}
          tokenData={tokenData}
          contextIceServers={hasContext ? context.tokenData?.iceServers : undefined}
          externalSessionStatus={hasContext ? (context.sessionStatus as any) : localSessionStatus}
          jitsiApi={jitsiApi}
          setJitsiApi={setJitsiApi}
          overlayRef={pip.overlayRef}
          pipPos={pip.pipPos}
          isExpanded={pip.isExpanded}
          setIsExpanded={pip.setIsExpanded}
          isFullscreen={pip.isFullscreen}
          setIsFullscreen={pip.setIsFullscreen}
          handleDragStart={pip.handleDragStart}
          onCloseError={() => { setOpen(false); setTokenError(null) }}
          onClosePresencial={() => setOpen(false)}
          onHangup={handleHangupCallLocal}
          onComplete={onComplete}
          ownerSpeechState={ownerSpeech.state}
          onResumeOwnerSpeech={() => ownerSpeech.resume()}
        />
      )}

      {showAiSummary && (
        <AiSummaryModal
          appointmentId={appointmentId}
          transcript={callTranscript}
          petName={petName}
          onClose={() => {
            setShowAiSummary(false)
            setJitsiApi(null)
            if (hasContext) context.closeCall()
            else setOpen(false)
          }}
        />
      )}
    </>
  )
}

export function VetVideoJoinButton(props: {
  appointmentId: string
  petName: string
  onComplete?: () => void
  variant?: 'compact' | 'default' | 'fullWidthPrimary'
  isVideo?: boolean
}) {
  return (
    <VideoRoom
      appointmentId={props.appointmentId}
      petName={props.petName}
      dateLabel=""
      role="vet"
      onComplete={props.onComplete}
      variant={props.variant}
      isVideo={props.isVideo}
    />
  )
}
