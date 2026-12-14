'use client'

import React, { useEffect, useRef, useState, useCallback } from 'react'
import { useVideoCall } from '@/contexts/VideoCallContext'
import JitsiRoom from './JitsiRoom'
import { AlertCircle, Loader2, Maximize2, PhoneOff, Mic, MicOff, Video, VideoOff } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition'
import WebRTCRoom from './WebRTCRoom'

export default function FloatingVideoOverlay() {
  const context = useVideoCall()

  const isOpen    = context?.isOpen  ?? false
  const isPiP     = context?.isPiP   ?? false
  const setPiP    = context?.setPiP
  const closeCall = context?.closeCall

  const [isFullscreen, setIsFullscreen] = useState(false)

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange)
  }, [])

  const ownerSpeech = useSpeechRecognition({
    appointmentId: context?.appointmentId || '',
    role: (context?.role as 'owner' | 'vet') || 'owner',
    enabled: Boolean(context?.role && isOpen),
  })

  const [jitsiApi, setJitsiApi] = useState<any>(null)
  const [isAudioMuted, setIsAudioMuted] = useState(false)
  const [isVideoMuted, setIsVideoMuted] = useState(false)

  useEffect(() => {
    if (!jitsiApi) return
    const onAudioMute = ({ muted }: { muted: boolean }) => setIsAudioMuted(muted)
    const onVideoMute = ({ muted }: { muted: boolean }) => setIsVideoMuted(muted)

    try {
      jitsiApi.addEventListener('audioMuteStatusChanged', onAudioMute)
      jitsiApi.addEventListener('videoMuteStatusChanged', onVideoMute)
    } catch {}

    return () => {
      try {
        jitsiApi.removeEventListener('audioMuteStatusChanged', onAudioMute)
        jitsiApi.removeEventListener('videoMuteStatusChanged', onVideoMute)
      } catch {}
    }
  }, [jitsiApi])

  const [sentinelEl, setSentinelEl] = useState<HTMLElement | null>(null)
  useEffect(() => {
    if (isPiP || !context?.appointmentId) {
      setSentinelEl(null)
      return
    }

    const id = `video-sentinel-${context.appointmentId}`

    const updateSentinel = () => {
      const el = document.getElementById(id)
      setSentinelEl(prev => (prev === el ? prev : el))
    }

    updateSentinel()

    const observer = new MutationObserver(() => {
      updateSentinel()
    })

    if (typeof document !== 'undefined' && document.body) {
      observer.observe(document.body, {
        childList: true,
        subtree: true,
      })
    }

    const interval = setInterval(updateSentinel, 200)

    return () => {
      observer.disconnect()
      clearInterval(interval)
    }
  }, [isPiP, context?.appointmentId])

  // ── Drag state ────────────────────────────────────────────────────────
  const overlayRef = useRef<HTMLDivElement>(null)

  // OS PiP State
  const [osPipWindow] = useState<Window | null>(null)

  const [pipPos, setPipPos] = useState<{ x: number; y: number } | null>(null)
  const [isExpanded] = useState(false)
  const isDragging  = useRef(false)
  const dragStart   = useRef({ x: 0, y: 0 })
  const initialPos  = useRef({ x: 0, y: 0 })

  // Reset position when floating starts
  useEffect(() => {
    if (!pipPos && typeof window !== 'undefined') {
      const width = isExpanded ? 760 : 380
      const height = isExpanded ? 480 : 235
      setPipPos({ x: window.innerWidth - width - 24, y: window.innerHeight - height - 24 })
    }
  }, [sentinelEl, isPiP, isExpanded]) // eslint-disable-line react-hooks/exhaustive-deps

  // Keep within bounds on resize
  useEffect(() => {
    const onResize = () => setPipPos(prev => {
      if (!prev) return null
      const width = isExpanded ? 760 : 380
      const height = isExpanded ? 480 : 235
      return {
        x: Math.max(8, Math.min(window.innerWidth  - width - 8, prev.x)),
        y: Math.max(8, Math.min(window.innerHeight - height - 8, prev.y)),
      }
    })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [isExpanded])

  const isDocked = Boolean(
    !isPiP &&
    !osPipWindow &&
    sentinelEl &&
    typeof document !== 'undefined' &&
    document.body.contains(sentinelEl)
  )
  const isFloating = !isDocked

  const handleDragStart = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (isDocked) return
    const target = e.target as HTMLElement
    if (target.closest('button') || target.closest('a')) return
    e.preventDefault()

    const cx = 'touches' in e ? e.touches[0].clientX : e.clientX
    const cy = 'touches' in e ? e.touches[0].clientY : e.clientY
    isDragging.current   = true
    dragStart.current    = { x: cx, y: cy }
    const width = isExpanded ? 760 : 380
    const height = isExpanded ? 480 : 235
    initialPos.current   = { x: pipPos?.x ?? (window.innerWidth - width - 24), y: pipPos?.y ?? (window.innerHeight - height - 24) }

    const move = (ev: MouseEvent | TouchEvent) => {
      if (!isDragging.current) return
      const mx = 'touches' in ev ? ev.touches[0].clientX : ev.clientX
      const my = 'touches' in ev ? ev.touches[0].clientY : ev.clientY
      
      const newX = Math.max(8, Math.min(window.innerWidth  - width - 8, initialPos.current.x + mx - dragStart.current.x))
      const newY = Math.max(8, Math.min(window.innerHeight - height - 8, initialPos.current.y + my - dragStart.current.y))

      if (overlayRef.current) {
        overlayRef.current.style.left = `${newX}px`
        overlayRef.current.style.top  = `${newY}px`
        overlayRef.current.style.bottom = 'auto'
        overlayRef.current.style.right  = 'auto'
      }
    }
    
    const up = (ev: MouseEvent | TouchEvent) => {
      isDragging.current = false
      const mx = 'changedTouches' in ev ? ev.changedTouches[0].clientX : (ev as MouseEvent).clientX
      const my = 'changedTouches' in ev ? ev.changedTouches[0].clientY : (ev as MouseEvent).clientY
      
      const newX = Math.max(8, Math.min(window.innerWidth  - width - 8, initialPos.current.x + mx - dragStart.current.x))
      const newY = Math.max(8, Math.min(window.innerHeight - height - 8, initialPos.current.y + my - dragStart.current.y))

      setPipPos({ x: newX, y: newY })

      document.removeEventListener('mousemove', move)
      document.removeEventListener('mouseup',   up)
      document.removeEventListener('touchmove', move)
      document.removeEventListener('touchend',  up)
    }
    
    document.addEventListener('mousemove', move)
    document.addEventListener('mouseup',   up)
    document.addEventListener('touchmove', move)
    document.addEventListener('touchend',  up)
  }, [isDocked, pipPos, isExpanded])

  if (!context || !isOpen || !context.isVideoCall) return null

  const { appointmentId, role, petName, dateLabel, tokenData, tokenLoading, tokenError } = context

  const style: React.CSSProperties = osPipWindow ? {
    width: '100%',
    height: '100vh',
    display: 'flex',
    flexDirection: 'column',
    background: '#0b0f19',
  } : isDocked ? {
    position:     'relative',
    width:        '100%',
    height:       '100%',
    maxHeight:    '100%',
    zIndex:       1,
    background:   '#0b0f19',
    display:      'flex',
    flexDirection:'column',
    overflow:     'hidden',
    contain:      'strict',
  } : {
    position:     'fixed',
    top:          pipPos ? pipPos.y : undefined,
    left:         pipPos ? pipPos.x : undefined,
    bottom:       pipPos ? undefined : '24px',
    right:        pipPos ? undefined : '24px',
    width:        isExpanded ? 'min(760px, calc(100vw - 32px))' : 'min(380px, calc(100vw - 32px))',
    height:       isExpanded ? 'min(480px, 75vh)' : 'min(235px, 38vh)',
    maxWidth:     'calc(100vw - 16px)',
    maxHeight:    'calc(100dvh - 16px)',
    borderRadius: '16px',
    zIndex:       9999,
    boxShadow:    '0 25px 50px -12px rgba(0,0,0,0.65), 0 10px 25px -5px rgba(0,0,0,0.45)',
    border:       '1.5px solid rgba(255,255,255,0.15)',
    overflow:     'hidden',
    background:   '#0b0f19',
    display:      'flex',
    flexDirection:'column',
    transition:   'all 0.2s ease',
  }

  const renderContent = () => {
    if (tokenError) {
      return (
        <div style={{
          width: '100%', height: '100%', background: '#0a0a0a',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          color: '#fff', padding: isPiP ? 12 : 20, textAlign: 'center', gap: isPiP ? 6 : 12,
        }}>
          <AlertCircle size={isPiP ? 20 : 40} color="#ef4444" />
          <p style={{ fontSize: isPiP ? 10 : 14, color: 'rgba(255,255,255,0.7)', maxWidth: 300, margin: 0 }}>
            {isPiP ? 'Error de conexión' : tokenError}
          </p>
          {!isPiP && (
            <button onClick={closeCall} style={{
              padding: '6px 14px', borderRadius: 8, border: 'none',
              background: '#ef4444', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer'
            }}>
              Cerrar
            </button>
          )}
        </div>
      )
    }

    if (tokenLoading || !tokenData) {
      return (
        <div style={{
          width: '100%', height: '100%', background: '#0b0f19',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#fff', gap: 8
        }}>
          <Loader2 size={isPiP ? 18 : 32} style={{ animation: 'spin 1.5s linear infinite' }} />
          {!isPiP && <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)', margin: 0 }}>Conectando llamada...</p>}
        </div>
      )
    }

    const isCompactRoom = isDocked || (isFloating && !isFullscreen)

    const VideoComponent = tokenData.provider === 'jitsi' ? (
      <JitsiRoom
        jitsiServerUrl={tokenData.jitsiServerUrl}
        roomName={tokenData.roomName}
        jwt={tokenData.jwt}
        role={role!}
        petName={petName}
        appointmentTitle={dateLabel || undefined}
        onHangup={closeCall!}
        compact={isCompactRoom}
        onApiReady={(api) => setJitsiApi(api)}
      />
    ) : (
      <WebRTCRoom
        appointmentId={appointmentId!}
        petName={petName}
        dateLabel={dateLabel}
        role={role!}
        compact={isCompactRoom}
        hideHangup={role === 'vet'}
        iceServers={tokenData?.iceServers}
        onHangup={closeCall!}
        disableSessionHook={true}
      />
    )

    return VideoComponent
  }

  const overlayElement = (
    <>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>

      <div
        ref={overlayRef}
        data-testid="floating-video-overlay"
        style={style}
        onMouseDown={isFloating ? handleDragStart : undefined}
        onTouchStart={isFloating ? handleDragStart : undefined}
      >
        {/* Video Content area */}
        <div style={{ flex: 1, position: 'relative', overflow: 'hidden', minHeight: 0 }}>
          {renderContent()}
          {role === 'owner' && ownerSpeech.state === 'denied' && (
            <div style={{ position: 'absolute', bottom: 90, left: 20, zIndex: 10000 }}>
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
          {/* PiP Mini Floating Action Pill (Comfortable 1-tap mic/cam/restore controls for Jitsi) */}
          {isPiP && tokenData?.provider === 'jitsi' && (
            <div style={{
              position: 'absolute',
              bottom: 12,
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              background: 'rgba(15, 23, 42, 0.88)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              padding: '6px 12px',
              borderRadius: 9999,
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.5)',
              zIndex: 30
            }}>
              <button
                type="button"
                onClick={() => jitsiApi?.executeCommand('toggleAudio')}
                title={isAudioMuted ? 'Activar micrófono' : 'Silenciar micrófono'}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  border: 'none',
                  background: isAudioMuted ? '#ef4444' : 'rgba(255, 255, 255, 0.12)',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                {isAudioMuted ? <MicOff size={15} /> : <Mic size={15} />}
              </button>

              <button
                type="button"
                onClick={() => jitsiApi?.executeCommand('toggleVideo')}
                title={isVideoMuted ? 'Activar cámara' : 'Apagar cámara'}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  border: 'none',
                  background: isVideoMuted ? '#ef4444' : 'rgba(255, 255, 255, 0.12)',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                {isVideoMuted ? <VideoOff size={15} /> : <Video size={15} />}
              </button>

              <button
                type="button"
                onClick={() => setPiP?.(false)}
                title="Restaurar a pantalla completa"
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  border: 'none',
                  background: 'rgba(255, 255, 255, 0.12)',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                <Maximize2 size={15} />
              </button>

              <button
                type="button"
                onClick={closeCall}
                title="Finalizar llamada"
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  border: 'none',
                  background: '#dc2626',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                <PhoneOff size={15} />
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  )

  if (osPipWindow) {
    return createPortal(overlayElement, osPipWindow.document.body)
  }
  if (typeof document !== 'undefined') {
    const target = isDocked ? sentinelEl! : document.body
    return createPortal(overlayElement, target)
  }
  return overlayElement
}
