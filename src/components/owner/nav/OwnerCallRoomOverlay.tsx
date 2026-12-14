'use client'

import React, { useState } from 'react'
import { X, AlertCircle, Loader2, Maximize2, Minimize2, PhoneOff } from 'lucide-react'
import JitsiRoom from '@/components/video/JitsiRoom'
import WebRTCRoom from '@/components/video/WebRTCRoom'
import TutorVideoCallView from '@/components/video/TutorVideoCallView'
import { RatingModal } from '@/components/video/WebRTCRoom'

interface OwnerCallRoomOverlayProps {
  openRoom: boolean
  incomingCallAppt: any
  isPiP: boolean
  pipPos: { x: number; y: number } | null
  setIsPiP: (val: boolean) => void
  handleDragStart: (e: React.MouseEvent | React.TouchEvent) => void
  callTokenData?: any
  callTokenLoading?: boolean
  callTokenError?: string | null
  jitsiTokenData?: any
  jitsiTokenLoading?: boolean
  jitsiTokenError?: string | null
  onCloseRoom: () => Promise<void>
  showRating: boolean
  onRatingDone: () => void
}

export default function OwnerCallRoomOverlay({
  openRoom,
  incomingCallAppt,
  isPiP,
  pipPos,
  setIsPiP,
  handleDragStart,
  callTokenData,
  callTokenLoading,
  callTokenError,
  jitsiTokenData,
  jitsiTokenLoading,
  jitsiTokenError,
  onCloseRoom,
  showRating,
  onRatingDone,
}: OwnerCallRoomOverlayProps) {
  const [showExitConfirm, setShowExitConfirm] = useState(false)
  const [jitsiApi, setJitsiApi] = useState<any>(null)

  const tokenData = callTokenData ?? jitsiTokenData
  const tokenLoading = callTokenLoading ?? jitsiTokenLoading
  const tokenError = callTokenError ?? jitsiTokenError

  const handleRequestClose = () => {
    if (tokenError) {
      onCloseRoom()
      return
    }
    setShowExitConfirm(true)
  }

  const handleConfirmExit = async () => {
    setShowExitConfirm(false)
    await onCloseRoom()
  }

  const cleanApptDate = incomingCallAppt?.appointment_date ? String(incomingCallAppt.appointment_date).split('T')[0] : null
  const callDateLabel = cleanApptDate
    ? `${new Date(`${cleanApptDate}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · ${(incomingCallAppt?.appointment_time || '').slice(0, 5)}`
    : undefined

  return (
    <>
      {openRoom && incomingCallAppt && (
        <div style={isPiP ? {
          position:     'fixed',
          top:          pipPos ? pipPos.y : undefined,
          left:         pipPos ? pipPos.x : undefined,
          bottom:       pipPos ? undefined : '24px',
          right:        pipPos ? undefined : '24px',
          width:        'min(380px, calc(100vw - 32px))',
          height:       'min(235px, 38vh)',
          borderRadius: '16px',
          zIndex:       9999,
          boxShadow:    '0 25px 50px -12px rgba(0,0,0,0.65), 0 10px 25px -5px rgba(0,0,0,0.45)',
          border:       '1.5px solid rgba(255,255,255,0.15)',
          overflow:     'hidden',
          background:   '#0b0f19',
          display:      'flex',
          flexDirection:'column',
          transition:   'all 0.2s ease',
        } : {
          position:     'fixed',
          top:          pipPos ? pipPos.y : undefined,
          left:         pipPos ? pipPos.x : undefined,
          bottom:       pipPos ? undefined : '24px',
          right:        pipPos ? undefined : '24px',
          width:        'min(760px, calc(100vw - 32px))',
          height:       'min(480px, 75vh)',
          borderRadius: '16px',
          zIndex:       9999,
          boxShadow:    '0 25px 50px -12px rgba(0,0,0,0.65), 0 10px 25px -5px rgba(0,0,0,0.45)',
          border:       '1.5px solid rgba(255,255,255,0.15)',
          overflow:     'hidden',
          background:   '#0b0f19',
          display:      'flex',
          flexDirection:'column',
          transition:   'all 0.2s ease',
        }}>
          {/* Header visible para mover/maximizar/cerrar */}
          <div 
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '0 12px', background: '#111827', flexShrink: 0,
              borderBottom: '1px solid rgba(255,255,255,.1)',
              position: 'relative', zIndex: 10,
              height: '34px',
              cursor: 'move',
              userSelect: 'none',
            }}
            onMouseDown={handleDragStart}
            onTouchStart={handleDragStart}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flex: 1 }}>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <p style={{ margin: 0, fontSize: 11, fontWeight: 800, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                Consulta · {incomingCallAppt.pets?.name ?? 'Mascota'}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0, alignItems: 'center' }}>
              <button 
                type="button"
                onClick={() => setIsPiP(!isPiP)}
                onTouchEnd={(e) => { e.stopPropagation(); setIsPiP(!isPiP) }}
                title={isPiP ? "Ampliar ventana" : "Reducir a miniatura"}
                style={{
                  width: 24, height: 24, borderRadius: '50%',
                  background: 'rgba(255,255,255,.1)', color: '#fff', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  border: '1px solid rgba(255,255,255,0.2)',
                }}
              >
                {isPiP ? <Maximize2 size={12} /> : <Minimize2 size={12} />}
              </button>
              <button 
                type="button"
                onClick={handleRequestClose}
                onTouchEnd={(e) => { e.stopPropagation(); handleRequestClose() }}
                title="Cerrar llamada"
                style={{
                  width: 24, height: 24, borderRadius: '50%',
                  background: '#ef4444', 
                  color: '#fff', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  border: 'none',
                }}
              >
                <X size={12} />
              </button>
            </div>
          </div>

          {/* Room content */}
          <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
            {tokenError ? (
              <div style={{
                width: '100%', height: '100%', background: '#0a0a0a',
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                color: '#fff', padding: 20, textAlign: 'center'
              }}>
                <AlertCircle size={48} color="#ef4444" style={{ marginBottom: 16 }} />
                <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Error de Conexión</h3>
                <p style={{ color: 'rgba(255,255,255,0.7)', maxWidth: 400, marginBottom: 20 }}>{tokenError}</p>
                <button onClick={onCloseRoom}
                  style={{ padding: '10px 20px', borderRadius: 12, border: 'none', background: '#ef4444', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
                  Cerrar
                </button>
              </div>
            ) : tokenLoading || !tokenData ? (
              <div style={{
                width: '100%', height: '100%', background: '#0b0f19',
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#fff'
              }}>
                <Loader2 size={32} style={{ animation: 'spin 1.5s linear infinite', marginBottom: 12 }} />
                <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.6)' }}>Conectando a la sala segura...</p>
              </div>
            ) : tokenData.provider === 'jitsi' ? (
              <TutorVideoCallView
                petName={incomingCallAppt.pets?.name ?? 'Mascota'}
                dateLabel={callDateLabel}
                jitsiApi={jitsiApi}
                onHangup={handleRequestClose}
                onTogglePiP={() => setIsPiP(!isPiP)}
                isPiP={isPiP}
              >
                <JitsiRoom
                  jitsiServerUrl={tokenData.jitsiServerUrl}
                  roomName={tokenData.roomName}
                  jwt={tokenData.jwt}
                  role="owner"
                  petName={incomingCallAppt.pets?.name ?? 'Mascota'}
                  userDisplayName={incomingCallAppt.owner_profile?.full_name || undefined}
                  appointmentTitle={`Consulta virtual · ${incomingCallAppt.pets?.name ?? ''}`}
                  onHangup={handleRequestClose}
                  compact={isPiP}
                  onApiReady={(api) => setJitsiApi(api)}
                />
              </TutorVideoCallView>
            ) : (
              <WebRTCRoom
                appointmentId={incomingCallAppt.id}
                petName={incomingCallAppt.pets?.name ?? 'Mascota'}
                dateLabel={callDateLabel}
                role="owner"
                compact={isPiP}
                iceServers={tokenData?.iceServers}
                onHangup={handleRequestClose}
                disableSessionHook={true}
              />
            )}

            {/* Modal de confirmación de salida / finalización para el tutor */}
            {showExitConfirm && (
              <div style={{
                position: 'absolute', inset: 0, zIndex: 100,
                background: 'rgba(11, 15, 25, 0.85)', backdropFilter: 'blur(8px)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                padding: '20px', animation: 'fade-in 0.2s ease-out'
              }}>
                <div style={{
                  background: '#1e293b', border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '24px', padding: '24px', maxWidth: '380px', width: '100%',
                  textAlign: 'center', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
                }}>
                  <div style={{
                    width: '48px', height: '48px', borderRadius: '16px',
                    background: 'rgba(239, 68, 68, 0.15)', color: 'var(--vp-coral, #3ba99c)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    margin: '0 auto 16px'
                  }}>
                    <PhoneOff size={24} />
                  </div>
                  <h3 style={{ margin: '0 0 8px', fontSize: '17px', fontWeight: 800, color: '#fff' }}>
                    ¿Deseas finalizar la consulta?
                  </h3>
                  <p style={{ margin: '0 0 20px', fontSize: '13px', color: '#94a3b8', lineHeight: 1.5 }}>
                    Al confirmar la salida, darás por concluida la videollamada de <strong style={{ color: '#fff' }}>{incomingCallAppt.pets?.name ?? 'tu mascota'}</strong> y podrás calificar la atención del veterinario.
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <button
                      onClick={handleConfirmExit}
                      style={{
                        width: '100%', padding: '12px 16px', borderRadius: '12px', border: 'none',
                        background: 'var(--vp-coral, #3ba99c)', color: '#fff', fontWeight: 700,
                        fontSize: '14px', cursor: 'pointer', boxShadow: '0 4px 12px rgba(59, 169, 156, 0.3)'
                      }}
                    >
                      Sí, finalizar consulta
                    </button>
                    <button
                      onClick={() => setShowExitConfirm(false)}
                      style={{
                        width: '100%', padding: '12px 16px', borderRadius: '12px',
                        border: '1px solid rgba(255,255,255,0.15)', background: 'transparent',
                        color: '#e2e8f0', fontWeight: 600, fontSize: '14px', cursor: 'pointer'
                      }}
                    >
                      Continuar en la llamada
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Post-call rating modal */}
      {showRating && incomingCallAppt && (
        <RatingModal
          appointmentId={incomingCallAppt.id}
          petName={incomingCallAppt.pets?.name ?? 'Mascota'}
          ratedBy="owner"
          onDone={onRatingDone}
        />
      )}
    </>
  )
}
