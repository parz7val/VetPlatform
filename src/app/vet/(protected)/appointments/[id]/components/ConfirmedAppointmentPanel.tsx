'use client'

import { Calendar } from 'lucide-react'

interface ConfirmedAppointmentPanelProps {
  appointmentId: string
  isFutureAppointment: boolean
  futureDateLabel: string
  onOpenReschedule: () => void
  onOpenCancel: () => void
}

export function ConfirmedAppointmentPanel({
  appointmentId,
  isFutureAppointment,
  futureDateLabel,
  onOpenReschedule,
  onOpenCancel,
}: ConfirmedAppointmentPanelProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {isFutureAppointment ? (
        <div
          style={{
            background: '#f0f9ff',
            border: '1.5px solid #bae6fd',
            borderRadius: 12,
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            color: '#0369a1',
          }}
        >
          <div style={{ fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Calendar size={18} style={{ color: '#0284c7' }} />
            Cita Programada para el Futuro
          </div>
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: '#0c4a6e' }}>
            Esta consulta está agendada para el <strong>{futureDateLabel}</strong>. El botón para iniciar la videollamada / consulta estará disponible el día de la cita.
          </p>
          <button
            disabled
            style={{
              width: '100%',
              justifyContent: 'center',
              background: '#cbd5e1',
              color: '#64748b',
              padding: '14px',
              borderRadius: 12,
              fontSize: 15,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              border: 'none',
              cursor: 'not-allowed',
              marginTop: 4,
            }}
          >
            Consulta disponible el día de la cita
          </button>
        </div>
      ) : (
        <button
          onClick={() => window.open(`/vet/consultation/${appointmentId}`, '_blank')}
          className="vp-btn vp-btn-primary"
          style={{
            width: '100%',
            justifyContent: 'center',
            background: '#4f46e5',
            padding: '14px',
            borderRadius: 12,
            fontSize: 15,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            border: 'none',
            cursor: 'pointer',
          }}
        >
          Iniciar consulta
        </button>
      )}

      <div style={{ display: 'flex', gap: 16 }}>
        <button
          onClick={onOpenReschedule}
          style={{
            flex: 1,
            justifyContent: 'center',
            color: 'var(--vp-coral)',
            border: '1.5px solid var(--vp-coral-soft)',
            background: 'var(--vp-white)',
            padding: '12px',
            borderRadius: 10,
            fontSize: 14,
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.2s',
          }}
        >
          Reprogramar cita
        </button>
        <button
          onClick={onOpenCancel}
          style={{
            flex: 1,
            justifyContent: 'center',
            color: 'var(--vp-coral)',
            border: '1.5px solid var(--vp-coral-soft)',
            background: 'var(--vp-white)',
            padding: '12px',
            borderRadius: 10,
            fontSize: 14,
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.2s',
          }}
        >
          Cancelar cita
        </button>
      </div>
    </div>
  )
}
