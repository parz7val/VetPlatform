'use client'

import React, { useState } from 'react'
import { Mic, MicOff, Video, VideoOff, Camera, CheckCircle, Settings, PhoneOff } from 'lucide-react'
import { VpSelect } from '@/components/shared/VpSelect'

export interface WebRTCControlBarProps {
  isMicMuted: boolean
  isCamOff: boolean
  compact: boolean
  hideHangup: boolean
  role: 'vet' | 'owner'
  remoteStream: MediaStream | null
  connectionState: RTCIceConnectionState | null
  snapshotFeedback: boolean
  audioDevices: MediaDeviceInfo[]
  videoDevices: MediaDeviceInfo[]
  selectedAudioId: string
  selectedVideoId: string
  onMuteMic: () => void
  onToggleCamera: () => void
  onSnapshot: () => void
  onSetAudioDevice: (id: string) => Promise<void>
  onSetVideoDevice: (id: string) => Promise<void>
  onHangup: () => void
}

export function WebRTCControlBar({
  isMicMuted,
  isCamOff,
  compact,
  hideHangup,
  role,
  remoteStream,
  connectionState,
  snapshotFeedback,
  audioDevices,
  videoDevices,
  selectedAudioId,
  selectedVideoId,
  onMuteMic,
  onToggleCamera,
  onSnapshot,
  onSetAudioDevice,
  onSetVideoDevice,
  onHangup,
}: WebRTCControlBarProps) {
  const [showSettings, setShowSettings] = useState(false)

  const isSnapshotDisabled = !remoteStream || (connectionState !== 'connected' && connectionState !== 'completed')

  return (
    <div style={{
      position: 'absolute',
      bottom: compact ? 10 : 24,
      left: '50%',
      transform: 'translateX(-50%)',
      display: 'flex',
      gap: compact ? 8 : 14,
      background: 'rgba(0,0,0,0.75)',
      padding: compact ? '6px 12px' : '10px 20px',
      borderRadius: 99,
      backdropFilter: 'blur(10px)',
      border: '1px solid rgba(255,255,255,0.1)',
      zIndex: 20,
    }}>
      <button
        type="button"
        onClick={onMuteMic}
        style={{
          width: compact ? 32 : 44,
          height: compact ? 32 : 44,
          borderRadius: '50%',
          border: 'none',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: isMicMuted ? '#ef4444' : 'rgba(255,255,255,0.15)',
          color: '#fff',
          transition: 'all 0.2s',
        }}
        title={isMicMuted ? 'Activar micrófono' : 'Mutear micrófono'}
      >
        {isMicMuted ? <MicOff size={compact ? 14 : 18} /> : <Mic size={compact ? 14 : 18} />}
      </button>

      <button
        type="button"
        onClick={onToggleCamera}
        style={{
          width: compact ? 32 : 44,
          height: compact ? 32 : 44,
          borderRadius: '50%',
          border: 'none',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: isCamOff ? '#ef4444' : 'rgba(255,255,255,0.15)',
          color: '#fff',
          transition: 'all 0.2s',
        }}
        title={isCamOff ? 'Encender cámara' : 'Apagar cámara'}
      >
        {isCamOff ? <VideoOff size={compact ? 14 : 18} /> : <Video size={compact ? 14 : 18} />}
      </button>

      {/* Captura de pantalla clínica para informe */}
      <button
        type="button"
        onClick={onSnapshot}
        disabled={isSnapshotDisabled}
        style={{
          width: compact ? 32 : 44,
          height: compact ? 32 : 44,
          borderRadius: '50%',
          border: 'none',
          cursor: isSnapshotDisabled ? 'not-allowed' : 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: snapshotFeedback ? 'var(--vp-coral)' : 'rgba(255,255,255,0.15)',
          color: '#fff',
          transition: 'all 0.2s',
          opacity: isSnapshotDisabled ? 0.4 : 1,
        }}
        title="Tomar captura clínica del paciente para el informe"
      >
        {snapshotFeedback ? <CheckCircle size={compact ? 14 : 18} /> : <Camera size={compact ? 14 : 18} />}
      </button>

      {/* Settings Button & Popover (oculto en modo compacto PiP) */}
      {!compact && (
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => setShowSettings(!showSettings)}
            style={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: showSettings ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.15)',
              color: '#fff',
              transition: 'all 0.2s',
            }}
            title="Configuración de dispositivos"
          >
            <Settings size={18} />
          </button>

          {showSettings && (
            <div style={{
              position: 'absolute',
              bottom: 60,
              right: -88,
              width: 250,
              background: 'rgba(20,20,35,0.95)',
              border: '1px solid rgba(255,255,255,0.15)',
              borderRadius: 14,
              padding: 12,
              boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              zIndex: 100,
              backdropFilter: 'blur(10px)',
            }}>
              <p style={{
                margin: 0,
                fontSize: 11,
                fontWeight: 700,
                color: 'rgba(255,255,255,0.5)',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}>
                Dispositivos
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ fontSize: 11, color: '#fff', textAlign: 'left' }}>Micrófono</label>
                <VpSelect
                  value={selectedAudioId}
                  onChange={(val) => onSetAudioDevice(val)}
                  size="sm"
                  placeholder="Seleccionar micrófono"
                  options={audioDevices.map(d => ({
                    value: d.deviceId,
                    label: d.label || `Micrófono ${d.deviceId.slice(0, 4)}`,
                  }))}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ fontSize: 11, color: '#fff', textAlign: 'left' }}>Cámara</label>
                <VpSelect
                  value={selectedVideoId}
                  onChange={(val) => onSetVideoDevice(val)}
                  size="sm"
                  placeholder="Seleccionar cámara"
                  options={videoDevices.map(d => ({
                    value: d.deviceId,
                    label: d.label || `Cámara ${d.deviceId.slice(0, 4)}`,
                  }))}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Botón de Colgar / Abandonar (oculto si hideHangup es true) */}
      {!hideHangup && (
        <button
          type="button"
          onClick={onHangup}
          style={{
            width: compact ? 32 : 44,
            height: compact ? 32 : 44,
            borderRadius: '50%',
            border: 'none',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#dc2626',
            color: '#fff',
            transition: 'all 0.2s',
          }}
          title={role === 'owner' ? 'Abandonar sala' : 'Finalizar llamada'}
        >
          <PhoneOff size={compact ? 14 : 18} />
        </button>
      )}
    </div>
  )
}

export default WebRTCControlBar
