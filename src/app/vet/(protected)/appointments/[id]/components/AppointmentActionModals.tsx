'use client'

import { Loader2 } from 'lucide-react'

interface CancelWarningModalProps {
  disabled: boolean
  isSubmitting: boolean
  onCancel: () => void
  onConfirm: () => Promise<void>
}

export function CancelWarningModal({
  disabled,
  isSubmitting,
  onCancel,
  onConfirm,
}: CancelWarningModalProps) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        background: 'rgba(0,0,0,.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backdropFilter: 'blur(4px)',
        padding: 20,
      }}
    >
      <div
        style={{
          background: '#fff',
          borderRadius: 16,
          padding: '24px 22px',
          maxWidth: 420,
          width: '100%',
          boxShadow: '0 20px 25px -5px rgba(0,0,0,0.15)',
          textAlign: 'left',
        }}
      >
        <h3 style={{ margin: '0 0 12px', fontSize: 18, fontWeight: 700, color: '#dc2626', display: 'flex', alignItems: 'center', gap: 6 }}>
          ⚠️ ¡Atención Crítica!
        </h3>
        <p style={{ margin: '0 0 20px', fontSize: 13.5, color: '#374151', lineHeight: 1.5 }}>
          Cancelar una cita previamente confirmada afectará negativamente tu valoración y visibilidad en el directorio público. ¿Estás seguro de que deseas proceder con la cancelación?
        </p>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            className="vp-btn vp-btn-secondary"
            onClick={onCancel}
            disabled={disabled}
            style={{ flex: 1, justifyContent: 'center' }}
          >
            Volver
          </button>
          <button
            type="button"
            className="vp-btn"
            onClick={onConfirm}
            disabled={disabled}
            style={{
              flex: 1.5,
              justifyContent: 'center',
              background: '#dc2626',
              color: '#fff',
              border: 'none',
              borderRadius: 12,
              fontWeight: 700,
              cursor: disabled ? 'not-allowed' : 'pointer',
            }}
          >
            {isSubmitting ? (
              <><Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> Cancelando...</>
            ) : (
              'Confirmar Cancelación'
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

interface RescheduleModalProps {
  newDate: string
  newTime: string
  disabled: boolean
  isSubmitting: boolean
  onDateChange: (val: string) => void
  onTimeChange: (val: string) => void
  onClose: () => void
  onConfirm: () => Promise<void>
}

export function RescheduleModal({
  newDate,
  newTime,
  disabled,
  isSubmitting,
  onDateChange,
  onTimeChange,
  onClose,
  onConfirm,
}: RescheduleModalProps) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        background: 'rgba(0,0,0,.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backdropFilter: 'blur(4px)',
        padding: 20,
      }}
    >
      <div
        style={{
          background: '#fff',
          borderRadius: 16,
          padding: '24px 22px',
          maxWidth: 420,
          width: '100%',
          boxShadow: '0 20px 25px -5px rgba(0,0,0,0.15)',
          textAlign: 'left',
        }}
      >
        <h3 style={{ margin: '0 0 12px', fontSize: 18, fontWeight: 700, color: 'var(--vp-ink)' }}>
          Reprogramar Cita
        </h3>
        <p style={{ margin: '0 0 20px', fontSize: 13.5, color: '#374151', lineHeight: 1.5 }}>
          Selecciona una nueva fecha y hora. Esta acción requerirá confirmación nuevamente y notificará al tutor.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
          <div>
            <label style={{ font: 'var(--vp-text-sm)', fontWeight: 600, color: 'var(--vp-ink)', display: 'block', marginBottom: 6 }}>
              Nueva Fecha:
            </label>
            <input
              type="date"
              value={newDate}
              onChange={e => onDateChange(e.target.value)}
              className="vp-input"
              style={{ width: '100%' }}
              disabled={disabled}
            />
          </div>
          <div>
            <label style={{ font: 'var(--vp-text-sm)', fontWeight: 600, color: 'var(--vp-ink)', display: 'block', marginBottom: 6 }}>
              Nueva Hora:
            </label>
            <input
              type="time"
              value={newTime}
              onChange={e => onTimeChange(e.target.value)}
              className="vp-input"
              style={{ width: '100%' }}
              disabled={disabled}
            />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            className="vp-btn vp-btn-secondary"
            onClick={onClose}
            disabled={disabled}
            style={{ flex: 1, justifyContent: 'center' }}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="vp-btn"
            onClick={onConfirm}
            disabled={disabled}
            style={{
              flex: 1.5,
              justifyContent: 'center',
              background: 'var(--vp-brand)',
              color: '#fff',
              border: 'none',
              borderRadius: 12,
              fontWeight: 700,
              cursor: disabled ? 'not-allowed' : 'pointer',
            }}
          >
            {isSubmitting ? (
              <><Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> Enviando...</>
            ) : (
              'Confirmar Cambio'
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
