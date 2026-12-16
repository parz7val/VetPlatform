'use client'

import React from 'react'
import { Loader2, AlertCircle, MicOff, X, Maximize2, Minimize2, Maximize, Minimize } from 'lucide-react'
import WebRTCRoom from '../WebRTCRoom'
import JitsiRoom from '../JitsiRoom'
import TutorVideoCallView from '../TutorVideoCallView'

interface LocalCallOverlayProps {
  appointmentId: string
  petName: string
  dateLabel: string
  role: 'vet' | 'owner'
  userDisplayName?: string
  appointmentTitle?: string
  isVideo?: boolean
  tokenError: string | null
  tokenData: any
  contextIceServers?: RTCIceServer[]
  externalSessionStatus: any
  jitsiApi: any
  setJitsiApi: (api: any) => void
  overlayRef: React.RefObject<HTMLDivElement | null>
  pipPos: { x: number; y: number } | null
  isExpanded: boolean
  setIsExpanded: React.Dispatch<React.SetStateAction<boolean>>
  isFullscreen: boolean
  setIsFullscreen: React.Dispatch<React.SetStateAction<boolean>>
  handleDragStart: (e: React.MouseEvent | React.TouchEvent) => void
  onCloseError: () => void
  onClosePresencial: () => void
  onHangup: (transcript?: string) => void
  onComplete?: () => void
  ownerSpeechState: string
  onResumeOwnerSpeech: () => void
}

export function LocalCallOverlay({
  appointmentId,
  petName,
  dateLabel,
  role,
  userDisplayName,
  appointmentTitle,
  isVideo,
  tokenError,
  tokenData,
  contextIceServers,
  externalSessionStatus,
  jitsiApi,
  setJitsiApi,
  overlayRef,
  pipPos,
  isExpanded,
  setIsExpanded,
  isFullscreen,
  setIsFullscreen,
  handleDragStart,
  onCloseError,
  onClosePresencial,
  onHangup,
  onComplete,
  ownerSpeechState,
  onResumeOwnerSpeech,
}: LocalCallOverlayProps) {
  if (tokenError) {
    return (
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
        <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13, margin: '0 0 16px' }}>{tokenError}</p>
        <button
          onClick={onCloseError}
          style={{ padding: '8px 16px', borderRadius: 8, border: 'none', background: 'var(--vp-coral)', color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 13 }}
        >
          Cerrar
        </button>
      </div>
    )
  }

  if (isVideo === false) {
    return (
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
          onClick={onClosePresencial}
          style={{ padding: '8px 16px', borderRadius: 8, border: 'none', background: 'var(--vp-coral)', color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 13 }}
        >
          Cerrar
        </button>
      </div>
    )
  }

  if (!tokenData) {
    return (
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
    )
  }

  return (
    <>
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
        <div
          style={{
            height: '34px', background: '#111827', borderBottom: '1px solid rgba(255,255,255,0.1)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 12px',
            cursor: isFullscreen ? 'default' : 'move', userSelect: 'none', flexShrink: 0
          }}
          onMouseDown={isFullscreen ? undefined : handleDragStart}
          onTouchStart={isFullscreen ? undefined : handleDragStart}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span style={{ fontSize: 11, fontWeight: 800, color: '#ffffff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {`Consulta · ${petName || 'Mascota'}`}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              onClick={() => setIsExpanded(prev => !prev)}
              title={isExpanded ? 'Reducir' : 'Ampliar'}
              style={{ width: 24, height: 24, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.1)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
            >
              {isExpanded ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
            </button>
            <button
              type="button"
              onClick={() => setIsFullscreen(prev => !prev)}
              title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
              style={{ width: 24, height: 24, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.1)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
            >
              {isFullscreen ? <Minimize size={12} /> : <Maximize size={12} />}
            </button>
            <button
              type="button"
              onClick={() => onHangup()}
              title="Colgar llamada"
              style={{ width: 24, height: 24, borderRadius: '50%', border: 'none', background: '#ef4444', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
            >
              <X size={12} />
            </button>
          </div>
        </div>

        <div style={{ flex: 1, position: 'relative', overflow: 'hidden', minHeight: 0 }}>
          {tokenData.provider === 'jitsi' ? (
            role === 'owner' ? (
              <TutorVideoCallView
                petName={petName}
                dateLabel={dateLabel}
                jitsiApi={jitsiApi}
                onHangup={onHangup}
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
                  onHangup={onHangup}
                  onApiReady={setJitsiApi}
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
                onHangup={onHangup}
                onApiReady={setJitsiApi}
              />
            )
          ) : (
            <WebRTCRoom
              appointmentId={appointmentId}
              petName={petName}
              dateLabel={dateLabel}
              role={role}
              compact={!isExpanded && !isFullscreen}
              iceServers={contextIceServers ?? tokenData?.iceServers}
              onHangup={onHangup}
              onComplete={onComplete}
              disableSessionHook={true}
              externalSessionStatus={externalSessionStatus}
            />
          )}
        </div>
      </div>

      {role === 'owner' && ownerSpeechState === 'denied' && (
        <div style={{ position: 'fixed', bottom: 90, left: 20, zIndex: 10000 }}>
          <button
            onClick={onResumeOwnerSpeech}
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
  )
}
