'use client'

import React from 'react'
import { AlertCircle } from 'lucide-react'

export interface VetEndCallModalProps {
  timeExpired: boolean
  remainingSeconds: number
  serviceDurationMinutes: number
  onCancel: () => void
  onConfirm: () => void
}

/** ── Modal de Confirmación de Finalización para el Veterinario ── */
export function VetEndCallModal({
  timeExpired,
  remainingSeconds,
  serviceDurationMinutes,
  onCancel,
  onConfirm,
}: VetEndCallModalProps) {
  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(0,0,0,.75)',
      zIndex: 10001,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20,
      backdropFilter: 'blur(4px)',
    }}>
      <div style={{
        background: '#fff',
        borderRadius: 24,
        padding: '28px 24px',
        maxWidth: 400,
        width: '100%',
        textAlign: 'center',
        boxShadow: '0 24px 48px rgba(0,0,0,.3)',
      }}>
        <div style={{
          width: 56,
          height: 56,
          borderRadius: '50%',
          background: timeExpired ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 16px',
        }}>
          <AlertCircle size={28} color={timeExpired ? '#16a34a' : '#ef4444'} />
        </div>

        <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 800, color: '#1c1c1e' }}>
          {timeExpired ? '¿Finalizar consulta virtual?' : '¿Finalizar consulta anticipadamente?'}
        </h3>

        <p style={{ margin: '0 0 20px', fontSize: 13, color: '#6b7280', lineHeight: 1.5 }}>
          {timeExpired
            ? `Se ha cumplido el tiempo de servicio asignado (${serviceDurationMinutes} min). Al confirmar, la consulta finalizará y se emitirá la factura borrador correspondiente.`
            : `Atención: Aún quedan ${Math.floor(remainingSeconds / 60)} min ${remainingSeconds % 60} sec del tiempo contratado. Si finalizas antes de tiempo sin causa justificada, la consulta se registrará como incompleta y no se generará el cobro.`
          }
        </p>

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            onClick={onCancel}
            style={{
              flex: 1,
              border: '1px solid #d1d5db',
              borderRadius: 12,
              padding: '12px',
              background: '#fff',
              color: '#374151',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            Volver a la llamada
          </button>
          <button
            type="button"
            onClick={onConfirm}
            style={{
              flex: 1,
              border: 'none',
              borderRadius: 12,
              padding: '12px',
              background: timeExpired ? 'var(--vp-coral, #3ba99c)' : '#ef4444',
              color: '#fff',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            {timeExpired ? 'Sí, finalizar' : 'Sí, cortar sin cobro'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default VetEndCallModal
