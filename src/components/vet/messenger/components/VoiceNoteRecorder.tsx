'use client'

import React from 'react'
import { Send, Trash2 } from 'lucide-react'

interface VoiceNoteRecorderProps {
  recordingState: 'recording' | 'locked'
  recordingDuration: number
  onRecordMove: (e: React.MouseEvent | React.TouchEvent) => void
  onRecordEnd: () => void
  onCancel: () => void
  onSendLocked: () => void
  formatDuration: (sec: number) => string
}

export function VoiceNoteRecorder({
  recordingState,
  recordingDuration,
  onRecordMove,
  onRecordEnd,
  onCancel,
  onSendLocked,
  formatDuration,
}: VoiceNoteRecorderProps) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        background: '#fff',
        borderRadius: 24,
        border: '1.5px solid var(--vp-coral)',
        padding: '6px 6px 6px 14px',
        boxShadow: '0 2px 12px rgba(239,86,74,0.1)',
        transition: 'border-color .15s',
        position: 'relative',
        touchAction: 'none',
      }}
      onMouseMove={onRecordMove}
      onTouchMove={onRecordMove}
      onMouseUp={onRecordEnd}
      onTouchEnd={onRecordEnd}
    >
      {/* Pulsing red dot and recording timer */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          color: '#ef564a',
          fontWeight: 700,
          fontSize: 13,
          flex: 1,
          userSelect: 'none',
        }}
      >
        <span
          className="recording-dot"
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: '#ef564a',
            animation: 'pulse-rec 1s infinite',
          }}
        />
        <span>Grabando {formatDuration(recordingDuration)}</span>

        {recordingState === 'recording' ? (
          <span
            style={{
              color: 'var(--vp-muted)',
              fontWeight: 400,
              marginLeft: 'auto',
              fontSize: 11.5,
            }}
          >
            ↑ Desliza hacia arriba para bloquear
          </span>
        ) : (
          <span style={{ color: '#15803d', fontWeight: 700, marginLeft: 'auto', fontSize: 11.5 }}>
            Bloqueado
          </span>
        )}
      </div>

      {/* Cancel Button */}
      <button
        type="button"
        onClick={onCancel}
        style={{
          width: 36,
          height: 36,
          borderRadius: '50%',
          border: 'none',
          background: 'transparent',
          color: 'var(--vp-muted)',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'color 0.15s',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.color = '#ef564a')}
        onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--vp-muted)')}
        title="Cancelar grabación"
      >
        <Trash2 size={16} />
      </button>

      {/* Send Locked Audio Button */}
      {recordingState === 'locked' && (
        <button
          type="button"
          onClick={onSendLocked}
          style={{
            width: 36,
            height: 36,
            borderRadius: '50%',
            border: 'none',
            background: 'var(--vp-coral)',
            color: '#fff',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          title="Enviar audio"
        >
          <Send size={15} strokeWidth={2.2} />
        </button>
      )}

      <style>{`
        @keyframes pulse-rec {
          0% { opacity: 0.3; }
          50% { opacity: 1; }
          100% { opacity: 0.3; }
        }
      `}</style>
    </div>
  )
}
