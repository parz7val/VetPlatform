'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { Video, Loader2, AlertCircle, MicOff, X, Maximize2, Minimize2, Maximize, Minimize } from 'lucide-react'
import { useCallSession } from '@/hooks/useCallSession'
import { useVideoCall } from '@/contexts/VideoCallContext'
import WebRTCRoom from './WebRTCRoom'
import AiSummaryModal from './AiSummaryModal'
import JitsiRoom from './JitsiRoom'
import TutorVideoCallView from './TutorVideoCallView'
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition'

interface VideoRoomProps {
  appointmentId:    string
  petName:          string
  dateLabel:        string
  role?:            'vet' | 'owner'
  variant?:         'default' | 'compact' | 'fullWidthPrimary'
  /** Nombre real del usuario para mostrarse dentro de Jitsi (ej: "Dr. Juan Pérez") */
  userDisplayName?: string
  /** Título de la cita para el subject de la sala (ej: "Consulta General - Max") */
  appointmentTitle?: string
  /**
   * Whether this appointment's modality is 'videollamada'. Defaults to
   * `true` (current behaviour) when the caller doesn't know the modality —
   * but callers that DO have the appointment object should always pass the
   * real value. A `false` here (presencial) must never mint a video token,
   * mirroring the defence-in-depth guard in VideoCallContext.openCall.
   */
  isVideo?:         boolean
  onHangup?:        () => void
  onComplete?:      () => void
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
  onComplete
}: VideoRoomProps) {
  // Use global video context if available (only applied for vet role)
  const context = useVideoCall()
  const hasContext = !!context && role === 'vet'

  // Local state fallbacks (for owner role)
  const [open, setOpen] = useState(false)
  const [showAiSummary, setShowAiSummary] = useState(false)
  const [tokenData, setTokenData] = useState<any>(null)
  const [tokenLoading, setTokenLoading] = useState(false)
  const [tokenError, setTokenError] = useState<string | null>(null)
  const [callTranscript, setCallTranscript] = useState<string>('')
  const [jitsiApi, setJitsiApi] = useState<any>(null)

  // Floating PiP state for local call
  const [pipPos, setPipPos] = useState<{ x: number; y: number } | null>(null)
  const [isExpanded, setIsExpanded] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const isDragging = useRef(false)
  const dragStart = useRef({ x: 0, y: 0 })
  const initialPos = useRef({ x: 0, y: 0 })
  const overlayRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open && !pipPos && typeof window !== 'undefined') {
      const width = isExpanded ? 760 : 380
      const height = isExpanded ? 480 : 235
      setPipPos({ x: window.innerWidth - width - 24, y: window.innerHeight - height - 24 })
    }
  }, [open, isExpanded]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onResize = () => setPipPos(prev => {
      if (!prev) return null
      const width = isExpanded ? 760 : 380
      const height = isExpanded ? 480 : 235
      return {
        x: Math.max(8, Math.min(window.innerWidth - width - 8, prev.x)),
        y: Math.max(8, Math.min(window.innerHeight - height - 8, prev.y)),
      }
    })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [isExpanded])

  const handleDragStart = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (isFullscreen) return
    const target = e.target as HTMLElement
    if (target.closest('button') || target.closest('a')) return
    e.preventDefault()

    const cx = 'touches' in e ? e.touches[0].clientX : e.clientX
    const cy = 'touches' in e ? e.touches[0].clientY : e.clientY
    isDragging.current = true
    dragStart.current = { x: cx, y: cy }
    const width = isExpanded ? 760 : 380
    const height = isExpanded ? 480 : 235
    initialPos.current = { x: pipPos?.x ?? (window.innerWidth - width - 24), y: pipPos?.y ?? (window.innerHeight - height - 24) }

    const move = (ev: MouseEvent | TouchEvent) => {
      if (!isDragging.current) return
      const mx = 'touches' in ev ? ev.touches[0].clientX : ev.clientX
      const my = 'touches' in ev ? ev.touches[0].clientY : ev.clientY

      const newX = Math.max(8, Math.min(window.innerWidth - width - 8, initialPos.current.x + mx - dragStart.current.x))
      const newY = Math.max(8, Math.min(window.innerHeight - height - 8, initialPos.current.y + my - dragStart.current.y))

      if (overlayRef.current) {
        overlayRef.current.style.left = `${newX}px`
        overlayRef.current.style.top = `${newY}px`
        overlayRef.current.style.bottom = 'auto'
        overlayRef.current.style.right = 'auto'
      }
    }

    const up = (ev: MouseEvent | TouchEvent) => {
      isDragging.current = false
      const mx = 'changedTouches' in ev ? ev.changedTouches[0].clientX : (ev as MouseEvent).clientX
      const my = 'changedTouches' in ev ? ev.changedTouches[0].clientY : (ev as MouseEvent).clientY

      const newX = Math.max(8, Math.min(window.innerWidth - width - 8, initialPos.current.x + mx - dragStart.current.x))
      const newY = Math.max(8, Math.min(window.innerHeight - height - 8, initialPos.current.y + my - dragStart.current.y))

      setPipPos({ x: newX, y: newY })

      document.removeEventListener('mousemove', move)
      document.removeEventListener('mouseup', up)
      document.removeEventListener('touchmove', move)
      document.removeEventListener('touchend', up)
    }

    document.addEventListener('mousemove', move)
    document.addEventListener('mouseup', up)
    document.addEventListener('touchmove', move)
    document.addEventListener('touchend', up)
  }, [isFullscreen, pipPos, isExpanded])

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
  
  // Resolve which values to use (context vs local)
  const isCallOpen = hasContext ? context.isOpen : open
  const isLoading = hasContext 
    ? context.tokenLoading 
    : tokenLoading
    
  const ownerSpeech = useSpeechRecognition({
    appointmentId,
    role: 'owner',
    enabled: role === 'owner' && isCallOpen
  })
  
  const vetInRoom = hasContext ? context.vetInRoom : localVetInRoom
  const ownerInRoom = hasContext ? context.ownerInRoom : localOwnerInRoom
  const isButtonActive = role === 'owner' ? vetInRoom : ownerInRoom

  // Register sentinel ID for vet portals
  useEffect(() => {
    if (hasContext && isCallOpen && appointmentId) {
      context.setTriggerSentinelId(`video-sentinel-${appointmentId}`)
      return () => {
        context.setTriggerSentinelId(null)
      }
    }
  }, [hasContext, isCallOpen, appointmentId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Local presence tracking for owner role
  useEffect(() => {
    if (hasContext || !open) return

    localTrackPresence(role)

    return () => {
      localUntrackPresence()
    }
  }, [hasContext, open, role, localTrackPresence, localUntrackPresence])

  // Guardia para que ring() se ejecute como máximo una vez por apertura de llamada.
  // Sin este ref, si sessionStatus vuelve a 'idle' (ej. ended→idle durante la sesión),
  // el effect lo re-dispara creando sesiones duplicadas y spam de notificaciones.
  const hasRungRef = React.useRef(false)

  // Resetear la guardia cuando la llamada se cierra
  useEffect(() => {
    if (!open) hasRungRef.current = false
  }, [open])

  // Local signaling — owner llama ring(), vet llama ring(vet)+accept() si entra directo
  useEffect(() => {
    if (hasContext || !open) return
    if (hasRungRef.current) return

    const initCallSession = async () => {
      if (role === 'owner') {
        if (localSessionStatus !== 'idle') return
        hasRungRef.current = true
        try {
          await localRing('owner')
        } catch (err: unknown) {
          // El fallo de timbre es no-bloqueante: la sala debe permanecer montada y activa.
          console.warn('[VideoRoom] owner ring signaling warning (non-fatal):', err)
        }
      } else if (role === 'vet') {
        // El vet entra directo por URL sin el contexto global — debe señalizar para
        // que el cronómetro del servicio arranque correctamente en la base de datos.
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
    // Defence in depth (mirrors VideoCallContext.openCall): a presencial
    // appointment has no video call — never fetch a video token for it,
    // even if a caller forgets to gate the button that led here.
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
        if (res.status === 400) {
          console.warn('[VideoRoom] Video token rejected (business rule):', msg)
        } else {
          console.error('[VideoRoom] Error fetching video token:', msg)
        }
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
    } else {
      if (open) {
        await handleHangupCallLocal()
      } else {
        await handleOpenLocal()
      }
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

      {/* ── Botón de Entrada (Diferenciado por Rol) ── */}
      {role === 'owner' ? (
        <button
          type="button"
          onClick={handleAction}
          disabled={isLoading}
          style={{
            width:       isCompact ? 'auto'      : '100%',
            padding:     isCompact ? '7px 12px'  : '13px 16px',
            marginBottom: isCompact ? 0 : 8,
            fontSize:    isCompact ? 12 : 14,
            borderRadius: isCompact ? 10 : 14,
            border: 'none',
            background: isCallOpen
              ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)'
              : (isButtonActive
                ? 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)'
                : 'linear-gradient(135deg, #6366f1 0%, #818cf8 100%)'),
            color: '#fff', fontFamily: 'inherit', fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            gap: isCompact ? 5 : 8,
            animation: (isButtonActive && !isCallOpen) ? 'pulse-green-btn 2s infinite' : 'none',
            transition: 'background .3s',
            opacity: isLoading ? 0.7 : 1,
          }}
        >
          {isLoading ? (
            <Loader2 size={isCompact ? 12 : 16} style={{ animation: 'spin 1.5s linear infinite' }} />
          ) : (
            <Video size={isCompact ? 12 : 16} strokeWidth={2.5} />
          )}
          {isCallOpen
            ? 'Salir'
            : (isCompact
              ? (isButtonActive ? 'Entrar (Vet en sala)' : 'Unirse')
              : (isButtonActive ? 'Entrar (Veterinario en sala)' : 'Unirse a videollamada'))}
        </button>
      ) : (
        <button
          type="button"
          onClick={handleAction}
          disabled={isLoading}
          style={variant === 'fullWidthPrimary' ? {
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            width: '100%', padding: '14px 16px', borderRadius: 12, border: 'none',
            background: isCallOpen
              ? '#ef4444' // Red if open
              : (isButtonActive ? '#10b981' : '#4f46e5'), // Green if ringing, otherwise Indigo
            color: '#fff', fontSize: 15, fontWeight: 600, cursor: 'pointer',
            transition: 'background .2s',
            animation: (isButtonActive && !isCallOpen) ? 'pulse-green-btn 2s infinite' : 'none',
            boxShadow: '0 4px 12px rgba(79, 70, 229, 0.25)',
          } : {
            display: 'inline-flex', alignItems: 'center', gap: 5,
            padding: '6px 12px', borderRadius: 8, border: 'none',
            background: isCallOpen
              ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)'
              : (isButtonActive
                ? 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)'
                : 'linear-gradient(135deg, #6366f1, #818cf8)'),
            color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer',
            animation: (isButtonActive && !isCallOpen) ? 'pulse-green-btn 2s infinite' : 'none',
            transition: 'opacity .2s',
            opacity: isLoading ? 0.7 : 1,
          }}
        >
          {isLoading ? (
            <Loader2 size={variant === 'fullWidthPrimary' ? 16 : 14} style={{ animation: 'spin 1.5s linear infinite' }} />
          ) : (
            <Video size={variant === 'fullWidthPrimary' ? 16 : 14} strokeWidth={2} />
          )}
          {isCallOpen
            ? 'Cerrar Videollamada'
            : (variant === 'fullWidthPrimary'
                ? (isButtonActive ? 'Unirse a la Videollamada' : 'Iniciar Consulta')
                : (isButtonActive ? 'Tutor en sala' : 'Videollamada'))}
        </button>
      )}

      {/* ── Vet portal placeholder (sentinel) ── */}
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
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
            boxSizing: 'border-box',
            maxWidth: '100%',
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

      {/* ── Local owner overlays (fallback) ── */}
      {!hasContext && open && (
        <>
          {tokenError ? (
            <div style={{
              position: 'fixed', bottom: '24px', right: '24px',
              width: 'min(380px, calc(100vw - 32px))',
              background: '#0a0a0a', zIndex: 9999,
              borderRadius: '16px', border: '1.5px solid rgba(239,68,68,0.3)',
              boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              color: '#fff', padding: 20, textAlign: 'center'
            }}>
              <AlertCircle size={32} color="#ef4444" style={{ marginBottom: 12 }} />
              <h3 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 6px' }}>Error de Conexión</h3>
              <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13, margin: '0 0 16px' }}>
                {tokenError}
              </p>
              <button
                onClick={() => { setOpen(false); setTokenError(null); }}
                style={{
                  padding: '8px 16px', borderRadius: 8, border: 'none',
                  background: 'var(--vp-coral)', color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 13
                }}
              >
                Cerrar
              </button>
            </div>
          ) : isVideo === false ? (
            <div style={{
              position: 'fixed', bottom: '24px', right: '24px',
              width: 'min(380px, calc(100vw - 32px))',
              background: '#0a0a0a', zIndex: 9999,
              borderRadius: '16px', border: '1.5px solid rgba(245,158,11,0.3)',
              boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              color: '#fff', padding: 20, textAlign: 'center'
            }}>
              <AlertCircle size={32} color="#f59e0b" style={{ marginBottom: 12 }} />
              <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13, margin: '0 0 16px' }}>
                Esta cita es presencial y no tiene videollamada.
              </p>
              <button
                onClick={() => setOpen(false)}
                style={{
                  padding: '8px 16px', borderRadius: 8, border: 'none',
                  background: 'var(--vp-coral)', color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 13
                }}
              >
                Cerrar
              </button>
            </div>
          ) : !tokenData ? (
            <div style={{
              position: 'fixed', bottom: '24px', right: '24px',
              width: 'min(380px, calc(100vw - 32px))', height: 'min(235px, 38vh)',
              background: '#0b0f19', zIndex: 9999,
              borderRadius: '16px', border: '1.5px solid rgba(255,255,255,0.15)',
              boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              color: '#fff', padding: 20
            }}>
              <Loader2 size={32} style={{ animation: 'spin 1.5s linear infinite', marginBottom: 12 }} />
              <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)', margin: 0 }}>Iniciando llamada segura...</p>
            </div>
          ) : (
            <div
              ref={overlayRef}
              style={isFullscreen ? {
                position: 'fixed', inset: 0, zIndex: 9999, background: '#0b0f19',
                display: 'flex', flexDirection: 'column', overflow: 'hidden'
              } : {
                position: 'fixed',
                top: pipPos ? pipPos.y : undefined,
                left: pipPos ? pipPos.x : undefined,
                bottom: pipPos ? undefined : '24px',
                right: pipPos ? undefined : '24px',
                width: isExpanded ? 'min(760px, calc(100vw - 32px))' : 'min(380px, calc(100vw - 32px))',
                height: isExpanded ? 'min(480px, 75vh)' : 'min(235px, 38vh)',
                borderRadius: '16px',
                zIndex: 9999,
                boxShadow: '0 25px 50px -12px rgba(0,0,0,0.65), 0 10px 25px -5px rgba(0,0,0,0.45)',
                border: '1.5px solid rgba(255,255,255,0.15)',
                overflow: 'hidden',
                background: '#0b0f19',
                display: 'flex',
                flexDirection: 'column',
                transition: 'all 0.2s ease',
              }}
            >
              {/* Header con arrastre y controles */}
              <div
                style={{
                  height: '34px',
                  background: '#111827',
                  borderBottom: '1px solid rgba(255,255,255,0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0 12px',
                  cursor: isFullscreen ? 'default' : 'move',
                  userSelect: 'none',
                  flexShrink: 0
                }}
                onMouseDown={isFullscreen ? undefined : handleDragStart}
                onTouchStart={isFullscreen ? undefined : handleDragStart}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span style={{
                    fontSize: 11, fontWeight: 800, color: '#ffffff',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                  }}>
                    {`Consulta · ${petName || 'Mascota'}`}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => setIsExpanded(prev => !prev)}
                    title={isExpanded ? 'Reducir' : 'Ampliar'}
                    style={{
                      width: 24, height: 24, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.2)',
                      background: 'rgba(255,255,255,0.1)', color: '#fff', display: 'flex',
                      alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
                    }}
                  >
                    {isExpanded ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsFullscreen(prev => !prev)}
                    title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
                    style={{
                      width: 24, height: 24, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.2)',
                      background: 'rgba(255,255,255,0.1)', color: '#fff', display: 'flex',
                      alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
                    }}
                  >
                    {isFullscreen ? <Minimize size={12} /> : <Maximize size={12} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleHangupCallLocal()}
                    title="Colgar llamada"
                    style={{
                      width: 24, height: 24, borderRadius: '50%', border: 'none',
                      background: '#ef4444', color: '#fff', display: 'flex',
                      alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
                    }}
                  >
                    <X size={12} />
                  </button>
                </div>
              </div>

              {/* Contenido de video */}
              <div style={{ flex: 1, position: 'relative', overflow: 'hidden', minHeight: 0 }}>
                {tokenData.provider === 'jitsi' ? (
                  role === 'owner' ? (
                    <TutorVideoCallView
                      petName={petName}
                      dateLabel={dateLabel}
                      jitsiApi={jitsiApi}
                      onHangup={handleHangupCallLocal}
                      onTogglePiP={() => setIsExpanded(prev => !prev)}
                      isPiP={!isExpanded && !isFullscreen}
                    >
                      <JitsiRoom
                        jitsiServerUrl={tokenData.jitsiServerUrl}
                        roomName={tokenData.roomName}
                        jwt={tokenData.jwt}
                        role={role}
                        petName={petName}
                        userDisplayName={userDisplayName}
                        appointmentTitle={appointmentTitle ?? dateLabel}
                        compact={!isExpanded && !isFullscreen}
                        onHangup={handleHangupCallLocal}
                        onApiReady={(api) => setJitsiApi(api)}
                      />
                    </TutorVideoCallView>
                  ) : (
                    <JitsiRoom
                      jitsiServerUrl={tokenData.jitsiServerUrl}
                      roomName={tokenData.roomName}
                      jwt={tokenData.jwt}
                      role={role}
                      petName={petName}
                      userDisplayName={userDisplayName}
                      appointmentTitle={appointmentTitle ?? dateLabel}
                      compact={!isExpanded && !isFullscreen}
                      onHangup={handleHangupCallLocal}
                      onApiReady={(api) => setJitsiApi(api)}
                    />
                  )
                ) : (
                  <WebRTCRoom
                    appointmentId={appointmentId}
                    petName={petName}
                    dateLabel={dateLabel}
                    role={role}
                    compact={!isExpanded && !isFullscreen}
                    iceServers={hasContext ? context.tokenData?.iceServers : tokenData?.iceServers}
                    onHangup={handleHangupCallLocal}
                    onComplete={onComplete}
                    disableSessionHook={true}
                    externalSessionStatus={hasContext ? (context.sessionStatus as any) : localSessionStatus}
                  />
                )}
              </div>
            </div>
          )}
          
          {role === 'owner' && ownerSpeech.state === 'denied' && (
            <div style={{ position: 'fixed', bottom: 90, left: 20, zIndex: 10000 }}>
              <button 
                onClick={() => ownerSpeech.resume()}
                style={{
                  background: 'rgba(239,68,68,0.9)', color: 'white', border: 'none',
                  padding: '8px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                  boxShadow: '0 4px 12px rgba(0,0,0,0.3)', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 6
                }}
              >
                <MicOff size={16} />
                Permitir micrófono para transcripción
              </button>
            </div>
          )}
        </>
      )}

      {/* ── Modal de Resumen Clínico IA ── */}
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

// Helper wrapper to export VetVideoJoinButton matching pre-existing component signature
export function VetVideoJoinButton(props: {
  appointmentId: string
  petName:       string
  onComplete?:   () => void
  variant?:      'compact' | 'default' | 'fullWidthPrimary'
  /** See VideoRoomProps.isVideo — pass the appointment's real modality when known. */
  isVideo?:      boolean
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
