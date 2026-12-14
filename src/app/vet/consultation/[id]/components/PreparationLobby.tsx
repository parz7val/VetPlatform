'use client'

import React, { useState, useEffect, useRef } from 'react'
import {
  PhoneOff,
  AlertCircle,
  VideoOff,
  Mic,
  MicOff,
  Video,
  Stethoscope,
  Calendar,
  CheckCircle2,
  Loader2,
  Play,
} from 'lucide-react'
import PetAvatar from '@/components/shared/PetAvatar'
import type { PreparationLobbyProps } from '../types'

export function PreparationLobby({
  isMobile,
  appointment,
  context,
  dateLabel,
  isVideo,
  onCancel,
  onEnterReview,
}: PreparationLobbyProps) {
  const [isMicOn, setIsMicOn] = useState(true)
  const [isCameraOn, setIsCameraOn] = useState(true)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)

  const isTerminal = ['completed', 'cancelled', 'expired'].includes(appointment.status)

  useEffect(() => {
    if (!isVideo || isTerminal) return
    let activeStream: MediaStream | null = null

    const initDevice = async () => {
      try {
        const devices = (await navigator.mediaDevices?.enumerateDevices().catch(() => [])) || []
        const hasVideo = devices.some((d) => d.kind === 'videoinput')
        const hasAudio = devices.some((d) => d.kind === 'audioinput')

        if (!hasVideo && !hasAudio) {
          setErrorMsg('No se detectó ningún micrófono o cámara.')
          setIsMicOn(false)
          setIsCameraOn(false)
          return
        }

        setIsCameraOn(hasVideo)
        setIsMicOn(hasAudio)

        let str: MediaStream | null = null
        try {
          str = await navigator.mediaDevices.getUserMedia({
            video: hasVideo ? true : false,
            audio: hasAudio ? true : true,
          })
        } catch {
          str = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
          setIsCameraOn(false)
          setIsMicOn(true)
        }

        activeStream = str
        setStream(str)
        if (videoRef.current && str) {
          videoRef.current.srcObject = str
        }
      } catch {
        setErrorMsg('Permisos de micrófono denegados o hardware no disponible.')
        setIsMicOn(false)
        setIsCameraOn(false)
      }
    }

    initDevice()
    return () => {
      if (activeStream) {
        activeStream.getTracks().forEach((t) => t.stop())
      }
    }
  }, [isVideo, isTerminal])

  useEffect(() => {
    if (stream) {
      stream.getAudioTracks().forEach((t) => {
        t.enabled = isMicOn
      })
      stream.getVideoTracks().forEach((t) => {
        t.enabled = isCameraOn
      })
    }
  }, [isMicOn, isCameraOn, stream])

  const handleStart = async () => {
    if (stream) {
      stream.getTracks().forEach((t) => t.stop())
    }
    if (isTerminal) {
      onEnterReview?.()
      return
    }
    if (context) {
      try {
        await context.openCall(
          appointment.id,
          'vet',
          appointment.pets?.name || 'Mascota',
          dateLabel,
          { startAudioMuted: !isMicOn, startVideoMuted: !isCameraOn, isVideo }
        )
      } catch (err: any) {
        setErrorMsg(err?.message || 'Error al iniciar la videollamada')
      }
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#f8fafc',
        padding: 20,
      }}
    >
      <div
        style={{
          background: '#fff',
          padding: isMobile ? 24 : 40,
          borderRadius: 24,
          boxShadow: '0 10px 40px rgba(0,0,0,0.05)',
          maxWidth: 500,
          width: '100%',
          textAlign: 'center',
        }}
      >
        <h1 style={{ fontSize: isMobile ? 20 : 24, color: 'var(--vp-ink)', marginBottom: 12, fontWeight: 800 }}>
          Iniciar consulta
        </h1>
        <p style={{ color: '#64748b', fontSize: 14, lineHeight: 1.6, marginBottom: 24 }}>
          {isVideo
            ? 'Configura tu cámara y micrófono antes de unirte. La consulta será analizada por la IA.'
            : 'La consulta será analizada por la IA.'}
        </p>

        {isTerminal ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              width: '100%',
              minHeight: 160,
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 16,
              marginBottom: 24,
              padding: 24,
              color: '#475569',
            }}
          >
            <PhoneOff size={32} color="#94a3b8" />
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, textAlign: 'center', color: '#64748b' }}>
              Esta consulta ya fue finalizada. La videollamada no se encuentra activa.
            </p>
          </div>
        ) : isVideo ? (
          <div
            style={{
              position: 'relative',
              width: '100%',
              aspectRatio: '16/9',
              background: '#111827',
              borderRadius: 16,
              overflow: 'hidden',
              marginBottom: 24,
            }}
          >
            {errorMsg ? (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#f87171',
                  padding: 20,
                  fontSize: 13,
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <AlertCircle size={32} />
                {errorMsg}
              </div>
            ) : (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  transform: 'scaleX(-1)',
                  opacity: isCameraOn ? 1 : 0,
                }}
              />
            )}

            {!isCameraOn && !errorMsg && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#94a3b8',
                }}
              >
                <VideoOff size={48} />
              </div>
            )}

            <div
              style={{
                position: 'absolute',
                bottom: 16,
                left: 0,
                right: 0,
                display: 'flex',
                justifyContent: 'center',
                gap: 16,
              }}
            >
              <button
                onClick={() => setIsMicOn(!isMicOn)}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: '50%',
                  border: 'none',
                  background: isMicOn ? 'rgba(255,255,255,0.2)' : '#ef4444',
                  color: '#fff',
                  backdropFilter: 'blur(8px)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                {isMicOn ? <Mic size={20} /> : <MicOff size={20} />}
              </button>
              <button
                onClick={() => setIsCameraOn(!isCameraOn)}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: '50%',
                  border: 'none',
                  background: isCameraOn ? 'rgba(255,255,255,0.2)' : '#ef4444',
                  color: '#fff',
                  backdropFilter: 'blur(8px)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                {isCameraOn ? <Video size={20} /> : <VideoOff size={20} />}
              </button>
            </div>
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              width: '100%',
              minHeight: 160,
              background: '#f1f5f9',
              borderRadius: 16,
              marginBottom: 24,
              padding: 24,
              color: '#475569',
            }}
          >
            <Stethoscope size={32} color="#64748b" />
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, textAlign: 'center' }}>
              Consulta presencial — la escucha del asistente comenzará al iniciar.
            </p>
          </div>
        )}

        <div
          style={{
            background: '#f1f5f9',
            padding: 16,
            borderRadius: 16,
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            textAlign: 'left',
            marginBottom: 24,
          }}
        >
          <PetAvatar
            photoUrl={appointment.pets?.photo_url ?? null}
            species={appointment.pets?.species ?? ''}
            size={48}
          />
          <div style={{ minWidth: 0, flex: 1 }}>
            <h3
              style={{
                margin: 0,
                color: 'var(--vp-ink)',
                fontSize: 16,
                fontWeight: 700,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {appointment.pets?.name}
            </h3>
            <p
              style={{
                margin: 0,
                color: '#64748b',
                fontSize: 13,
                marginTop: 4,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {appointment.pets?.species} • {appointment.pets?.breed}
            </p>
          </div>
        </div>

        {(() => {
          if (isTerminal) {
            const statusLabels: Record<string, string> = {
              completed: 'finalizada',
              cancelled: 'cancelada',
              expired: 'expirada',
            }
            return (
              <div
                style={{
                  background: '#f8fafc',
                  border: '1.5px solid #e2e8f0',
                  borderRadius: 16,
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: 14,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    color: '#475569',
                  }}
                >
                  <CheckCircle2 size={18} style={{ color: '#10b981' }} />
                  Consulta {statusLabels[appointment.status] || appointment.status}
                </div>
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: '#64748b' }}>
                  Esta cita ya ha sido {statusLabels[appointment.status] || appointment.status}. Puedes acceder al
                  espacio de trabajo para revisar el informe y las notas clínicas.
                </p>
                <button
                  type="button"
                  onClick={() => onEnterReview?.()}
                  style={{
                    width: '100%',
                    padding: '14px 20px',
                    background: 'var(--vp-coral)',
                    color: '#fff',
                    borderRadius: 12,
                    border: 'none',
                    fontSize: 14,
                    fontWeight: 700,
                    cursor: 'pointer',
                    marginTop: 4,
                  }}
                >
                  Ver informe y notas clínicas
                </button>
              </div>
            )
          }

          const now = new Date()
          const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
          const isFuture = Boolean(
            appointment.appointment_date && (appointment.appointment_date as string) > todayStr
          )

          if (isFuture) {
            return (
              <div
                style={{
                  background: '#f0f9ff',
                  border: '1.5px solid #bae6fd',
                  borderRadius: 16,
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  color: '#0369a1',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: 14,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <Calendar size={18} style={{ color: '#0284c7' }} />
                  Consulta Programada para el Futuro
                </div>
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: '#0c4a6e' }}>
                  Esta cita está agendada para el <strong>{dateLabel}</strong>. Podrás ingresar a la sala el día de la
                  cita.
                </p>
                <button
                  disabled
                  style={{
                    width: '100%',
                    padding: '14px 20px',
                    background: '#cbd5e1',
                    color: '#64748b',
                    borderRadius: 12,
                    border: 'none',
                    fontSize: 14,
                    fontWeight: 700,
                    cursor: 'not-allowed',
                    marginTop: 4,
                  }}
                >
                  Consulta disponible el día de la cita
                </button>
              </div>
            )
          }

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {isVideo && (
                <div
                  style={{
                    background: '#f8fafc',
                    borderRadius: 16,
                    padding: '12px 16px',
                    border: '1px solid #e2e8f0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    textAlign: 'left',
                  }}
                >
                  <div>
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 700,
                        color: '#64748b',
                        textTransform: 'uppercase',
                        letterSpacing: '.06em',
                        display: 'block',
                      }}
                    >
                      Servidor de Conexión
                    </span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--vp-ink)' }}>
                      Telemedicina VetPlatform
                    </span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      background: '#ecfdf5',
                      border: '1px solid #a7f3d0',
                      padding: '5px 10px',
                      borderRadius: 20,
                    }}
                  >
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981' }} />
                    <span style={{ fontSize: 11, fontWeight: 700, color: '#047857' }}>Línea Segura</span>
                  </div>
                </div>
              )}

              <button
                onClick={handleStart}
                disabled={context?.tokenLoading}
                style={{
                  width: '100%',
                  padding: '16px 24px',
                  background: 'var(--vp-brand)',
                  color: '#fff',
                  borderRadius: 14,
                  border: 'none',
                  fontSize: 16,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 10,
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(79, 70, 229, 0.2)',
                }}
              >
                {context?.tokenLoading ? (
                  <>
                    <Loader2 size={20} className="animate-spin" /> Conectando...
                  </>
                ) : (
                  <>
                    <Play size={20} fill="currentColor" /> Comenzar consulta
                  </>
                )}
              </button>
            </div>
          )
        })()}
        <button
          onClick={onCancel}
          style={{
            width: '100%',
            marginTop: 16,
            padding: '12px',
            background: 'transparent',
            color: '#64748b',
            border: 'none',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Volver
        </button>
      </div>
    </div>
  )
}
