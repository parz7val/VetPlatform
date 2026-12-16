'use client'

import { CheckCircle, XCircle, Loader2, Video, Calendar } from 'lucide-react'

interface PendingAppointmentPanelProps {
  isVideo: boolean
  notes: string
  cancelReason: string
  disabled: boolean
  onNotesChange: (val: string) => void
  onCancelReasonChange: (val: string) => void
  onConfirm: () => void
  onCancel: () => void
  onOpenReschedule: () => void
}

export function PendingAppointmentPanel({
  isVideo,
  notes,
  cancelReason,
  disabled,
  onNotesChange,
  onCancelReasonChange,
  onConfirm,
  onCancel,
  onOpenReschedule,
}: PendingAppointmentPanelProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {isVideo && (
        <div
          style={{
            background: 'linear-gradient(135deg, rgba(99,102,241,.08), rgba(129,140,248,.08))',
            border: '1px solid rgba(99,102,241,.2)',
            borderRadius: 10,
            padding: '12px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 13,
            color: '#4f46e5',
            fontWeight: 500,
          }}
        >
          <Video size={15} strokeWidth={2} style={{ flexShrink: 0 }} />
          Esta es una consulta virtual. Al confirmar, el tutor recibirá el enlace de videollamada.
        </div>
      )}

      <div>
        <label style={{ font: 'var(--vp-text-sm)', fontWeight: 600, color: 'var(--vp-ink)', display: 'block', marginBottom: 6 }}>
          Nota para el tutor (opcional):
        </label>
        <textarea
          value={notes}
          onChange={e => onNotesChange(e.target.value)}
          placeholder="Ej. Favor de traer carnet de vacunación..."
          className="vp-input"
          rows={2}
          style={{ fontSize: 13, width: '100%', resize: 'vertical' }}
          disabled={disabled}
        />
      </div>

      <div>
        <label style={{ font: 'var(--vp-text-sm)', fontWeight: 600, color: 'var(--vp-ink)', display: 'block', marginBottom: 6 }}>
          Motivo de rechazo (opcional si cancela):
        </label>
        <input
          type="text"
          value={cancelReason}
          onChange={e => onCancelReasonChange(e.target.value)}
          placeholder="Ej. Horario no disponible..."
          className="vp-input"
          style={{ fontSize: 13 }}
          disabled={disabled}
        />
      </div>

      <div style={{ display: 'flex', gap: 12, marginTop: 4 }}>
        <button
          onClick={onConfirm}
          disabled={disabled}
          className="vp-btn vp-btn-primary"
          style={{ flex: 1, justifyContent: 'center', background: 'var(--vp-success-fg, #1D9E75)' }}
        >
          {disabled ? (
            <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Cargando...</>
          ) : (
            <><CheckCircle size={16} /> Confirmar cita</>
          )}
        </button>
        <button
          onClick={onCancel}
          disabled={disabled}
          className="vp-btn vp-btn-secondary"
          style={{ flex: 1, justifyContent: 'center' }}
        >
          {disabled ? (
            <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Cargando...</>
          ) : (
            <><XCircle size={16} style={{ color: 'var(--vp-danger-fg)' }} /> Rechazar</>
          )}
        </button>
      </div>

      <button
        onClick={onOpenReschedule}
        disabled={disabled}
        className="vp-btn vp-btn-secondary"
        style={{ width: '100%', justifyContent: 'center', display: 'flex', alignItems: 'center', gap: 8 }}
      >
        <Calendar size={16} /> Solicitar Reprogramación
      </button>
    </div>
  )
}
