'use client'

import React from 'react'
import { Video, Loader2, PhoneOff } from 'lucide-react'

export interface CallingOverlayProps {
  status: 'ringing' | 'rejected'
  onCancel: () => void
}

/** ── Overlay bloqueante mientras el receptor no ha aceptado la llamada o no está disponible ── */
export function CallingOverlay({
  status,
  onCancel,
}: CallingOverlayProps) {
  return (
    <div style={{
      position: 'absolute', inset: 0, zIndex: 20,
      background: 'rgba(10,10,30,0.88)',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      gap: 20,
      backdropFilter: 'blur(4px)',
    }}>
      {status === 'ringing' ? (
        <>
          <div style={{
            width: 80, height: 80, borderRadius: '50%',
            background: 'linear-gradient(135deg,#6366f1,#818cf8)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            animation: 'pulse-ring 1.8s ease-in-out infinite',
          }}>
            <Video size={36} color="#fff" strokeWidth={2.5} />
          </div>
          <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#fff' }}>
            Llamando...
          </p>
          <p style={{ margin: 0, fontSize: 13, color: 'rgba(255,255,255,.55)', textAlign: 'center', maxWidth: 260 }}>
            Aguarda mientras se establece la conexión. Puedes verificar tu cámara y micrófono.
          </p>
          <Loader2 size={22} color="rgba(255,255,255,.4)" style={{ animation: 'spin 1.5s linear infinite' }} />
          <button
            type="button"
            onClick={onCancel}
            style={{
              marginTop: 8, display: 'flex', alignItems: 'center', gap: 8,
              padding: '10px 20px', borderRadius: 12, border: 'none',
              background: 'rgba(239,68,68,.15)', color: '#f87171',
              fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
            }}
          >
            <PhoneOff size={14} /> Cancelar llamada
          </button>
        </>
      ) : (
        <>
          <div style={{
            width: 70, height: 70, borderRadius: '50%',
            background: 'rgba(239,68,68,.2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <PhoneOff size={30} color="#f87171" />
          </div>
          <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#fff' }}>
            Usuario no disponible
          </p>
          <p style={{ margin: 0, fontSize: 13, color: 'rgba(255,255,255,.55)', textAlign: 'center', maxWidth: 260 }}>
            El participante no puede atender en este momento. Por favor, reintente más tarde.
          </p>
          <button
            type="button"
            onClick={onCancel}
            style={{
              padding: '11px 24px', borderRadius: 12, border: 'none',
              background: 'var(--vp-coral)', color: '#fff',
              fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
            }}
          >
            Cerrar
          </button>
        </>
      )}
    </div>
  )
}

export default CallingOverlay
