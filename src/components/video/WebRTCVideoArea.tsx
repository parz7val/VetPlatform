'use client'

import React from 'react'
import { Mic, AlertCircle, Loader2, CheckCircle, VideoOff } from 'lucide-react'
import { VideoStream } from './VideoStream'

export interface WebRTCVideoAreaProps {
  remoteStream: MediaStream | null
  localStream: MediaStream | null
  connectionState: RTCIceConnectionState | null
  permissionState: 'loading' | 'prompt' | 'granted' | 'denied'
  error: 'PERMISSION_DENIED' | 'DEVICE_NOT_FOUND' | 'SYSTEM_DENIED' | null
  isCamOff: boolean
  compact: boolean
  realtimeStatus: string
  snapshotFlash: boolean
  snapshotFeedback: boolean
  remoteVideoRef: React.RefObject<HTMLVideoElement | null>
  onRequestPermissions: () => void
  onClose: () => void
  children?: React.ReactNode
}

export function WebRTCVideoArea({
  remoteStream,
  localStream,
  connectionState,
  permissionState,
  error,
  isCamOff,
  compact,
  realtimeStatus,
  snapshotFlash,
  snapshotFeedback,
  remoteVideoRef,
  onRequestPermissions,
  onClose,
  children,
}: WebRTCVideoAreaProps) {
  return (
    <div style={{
      flex: 1,
      display: 'flex',
      position: 'relative',
      background: '#0a0a0a',
      justifyContent: 'center',
      alignItems: 'center',
      overflow: 'hidden',
    }}>
      {/* Realtime Connection Warning */}
      {realtimeStatus && ['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(realtimeStatus) && (
        <div style={{
          position: 'absolute',
          top: 20,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 40,
          background: '#fee2e2',
          color: '#991b1b',
          border: '1px solid #f87171',
          padding: '10px 16px',
          borderRadius: 12,
          fontSize: 13,
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
        }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#dc2626' }} />
          <span>Conexión inestable. Intentando reconectar...</span>
        </div>
      )}

      {/* Remote Video (Full Screen) or Permission / Error / Connecting */}
      {permissionState === 'prompt' ? (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: compact ? 8 : 16,
          padding: compact ? 12 : 20,
          textAlign: 'center',
          maxWidth: compact ? 300 : 400,
        }}>
          <div style={{
            width: compact ? 40 : 64,
            height: compact ? 40 : 64,
            borderRadius: '50%',
            background: 'rgba(99,102,241,0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <Mic size={compact ? 20 : 32} color="#818cf8" />
          </div>
          <h3 style={{ margin: 0, fontSize: compact ? 14 : 18, fontWeight: 700, color: '#fff' }}>
            Permisos de Cámara y Micrófono
          </h3>
          <p style={{ margin: 0, fontSize: compact ? 11 : 14, color: 'rgba(255,255,255,0.7)', lineHeight: compact ? 1.35 : 1.5 }}>
            Para unirte a la videollamada, necesitamos acceder a tu cámara y micrófono. Haz clic en continuar y acepta el aviso del navegador.
          </p>
          <button
            type="button"
            onClick={onRequestPermissions}
            style={{
              marginTop: compact ? 4 : 8,
              padding: compact ? '8px 18px' : '12px 24px',
              borderRadius: compact ? 8 : 12,
              border: 'none',
              background: 'var(--vp-coral)',
              color: '#fff',
              fontSize: compact ? 12 : 14,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Continuar
          </button>
        </div>
      ) : error ? (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: compact ? 8 : 16,
          color: '#fca5a5',
          padding: compact ? 12 : 20,
          textAlign: 'center',
          maxWidth: compact ? 300 : 400,
        }}>
          <AlertCircle size={compact ? 32 : 48} color="#ef4444" />
          <h3 style={{ margin: 0, fontSize: compact ? 14 : 18, fontWeight: 700, color: '#fff' }}>
            Error de Acceso a Medios
          </h3>
          <p style={{ margin: 0, fontSize: compact ? 11 : 14, color: 'rgba(255,255,255,0.7)', lineHeight: compact ? 1.35 : 1.5 }}>
            {error === 'PERMISSION_DENIED'
              ? 'Permiso de cámara/micrófono denegado. Habilita el acceso en la barra de direcciones de tu navegador para unirte.'
              : error === 'DEVICE_NOT_FOUND'
              ? 'No se encontró cámara ni micrófono. Verifica que estén conectados a tu dispositivo.'
              : 'Acceso a cámara/micrófono fallido. Asegúrate de que otra aplicación no los esté utilizando.'}
          </p>
          <button
            type="button"
            onClick={onClose}
            style={{
              marginTop: compact ? 4 : 8,
              padding: compact ? '6px 16px' : '10px 20px',
              borderRadius: compact ? 8 : 12,
              border: 'none',
              background: 'var(--vp-coral)',
              color: '#fff',
              fontSize: compact ? 12 : 13,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Cerrar
          </button>
        </div>
      ) : remoteStream && (connectionState === 'connected' || connectionState === 'completed') ? (
        <VideoStream videoRef={remoteVideoRef} stream={remoteStream} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: compact ? 8 : 12, color: 'rgba(255,255,255,0.6)' }}>
          <Loader2 size={compact ? 22 : 32} style={{ animation: 'spin 1.5s linear infinite' }} />
          <p style={{ margin: 0, fontSize: compact ? 12 : 14 }}>
            Estableciendo conexión segura WebRTC...
          </p>
        </div>
      )}

      {/* Flash visual de captura */}
      {snapshotFlash && (
        <div style={{ position: 'absolute', inset: 0, background: '#ffffff', opacity: 0.8, zIndex: 30, pointerEvents: 'none', transition: 'opacity 0.25s' }} />
      )}

      {/* Feedback de captura clínica tomada */}
      {snapshotFeedback && (
        <div style={{
          position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)',
          background: 'rgba(15, 23, 42, 0.92)', color: '#fff', padding: '6px 14px',
          borderRadius: 20, fontSize: 11, fontWeight: 700, zIndex: 35,
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.2)',
          display: 'flex', alignItems: 'center', gap: 6, backdropFilter: 'blur(8px)',
        }}>
          <CheckCircle size={13} color="var(--vp-coral)" />
          Captura clínica guardada
        </div>
      )}

      {/* Local Video preview (Flotante Picture-in-Picture) */}
      {localStream && (
        <div style={{
          position: 'absolute',
          top: compact ? 8 : 16,
          right: compact ? 8 : 16,
          width: compact ? 72 : 110,
          height: compact ? 96 : 150,
          borderRadius: compact ? 10 : 14,
          overflow: 'hidden',
          boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
          border: '2px solid rgba(255,255,255,0.2)',
          background: '#1a1a2e',
          zIndex: 20,
        }}>
          {isCamOff ? (
            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1a1a2e' }}>
              <VideoOff size={compact ? 16 : 24} color="rgba(255,255,255,0.4)" />
            </div>
          ) : (
            <VideoStream stream={localStream} muted={true} style={{ transform: 'scaleX(-1)' }} />
          )}
        </div>
      )}

      {children}
    </div>
  )
}

export default WebRTCVideoArea
