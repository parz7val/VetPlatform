'use client'

import React from 'react'
import { PhoneCall, PhoneOff, Video, Clock } from 'lucide-react'
import type { IncomingVetCall } from '@/hooks/useVetIncomingCall'

interface VetIncomingCallModalProps {
  incoming: IncomingVetCall | null
  isPostponing: boolean
  setIsPostponing: (isPostponing: boolean) => void
  onAccept: (appointmentId: string) => void
  onReject: (appointmentId: string, reason?: string) => void
}

export default function VetIncomingCallModal({
  incoming,
  isPostponing,
  setIsPostponing,
  onAccept,
  onReject,
}: VetIncomingCallModalProps) {
  if (!incoming) return null

  return (
    <div className="vp-incoming-overlay">
      <div className="vp-incoming-card">
        {/* Pulsing ring */}
        <div style={{ position: 'relative', display: 'inline-flex', marginBottom: 16 }}>
          <div
            className="inc-ring"
            style={{
              width: 72,
              height: 72,
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #ef4444, #dc2626)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              animation: 'ring-pulse 1.4s infinite',
            }}
          >
            <PhoneCall size={30} color="#fff" strokeWidth={2} />
          </div>
        </div>

        <p
          className="inc-title"
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: '#dc2626',
            textTransform: 'uppercase',
            letterSpacing: '.08em',
            margin: '0 0 6px',
          }}
        >
          🚨 Videollamada entrante
        </p>
        <p
          className="inc-name"
          style={{
            fontSize: 24,
            fontWeight: 800,
            color: '#1c1c1e',
            margin: '0 0 4px',
            fontFamily: 'var(--vp-font-display)',
          }}
        >
          {incoming.pet_name}
        </p>
        <p
          className="inc-owner"
          style={{
            fontSize: 14,
            color: '#8e8e93',
            margin: '0 0 16px',
          }}
        >
          Propietario: {incoming.owner_name}
        </p>
        <p
          className="inc-reason"
          style={{
            fontSize: 13,
            color: '#3c3c43',
            background: '#f9f9f9',
            borderRadius: 10,
            padding: '12px 16px',
            margin: '0 0 16px',
            lineHeight: 1.5,
          }}
        >
          {incoming.reason}
        </p>

        {/* Action buttons */}
        {isPostponing ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 16, width: '100%' }}>
            <p className="inc-title" style={{ fontSize: 15, fontWeight: 700, color: '#1c1c1e', marginBottom: 4 }}>
              ¿En cuánto tiempo te conectarás?
            </p>
            {[5, 10, 15].map((min) => (
              <button
                key={min}
                type="button"
                onClick={() =>
                  onReject(
                    incoming.appointment_id,
                    `El veterinario pospuso la videollamada. Te atenderá en ${min} minutos.`
                  )
                }
                className="inc-postpone-btn"
              >
                En {min} minutos
              </button>
            ))}
            <button
              type="button"
              onClick={() => setIsPostponing(false)}
              style={{
                padding: 12,
                background: 'transparent',
                border: 'none',
                color: 'inherit',
                opacity: 0.8,
                textDecoration: 'underline',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              Volver
            </button>
          </div>
        ) : (
          <div className="inc-actions">
            <button
              type="button"
              className="inc-btn-reject"
              onClick={() =>
                onReject(
                  incoming.appointment_id,
                  'El veterinario no puede atender la llamada en este momento.'
                )
              }
            >
              <div>
                <PhoneOff size={24} />
              </div>
              <span>Rechazar</span>
            </button>

            <button
              type="button"
              className="inc-btn-accept"
              onClick={() => onAccept(incoming.appointment_id)}
            >
              <div>
                <Video size={30} />
              </div>
              <span>Aceptar</span>
            </button>

            <button
              type="button"
              className="inc-btn-postpone"
              onClick={() => setIsPostponing(true)}
            >
              <div>
                <Clock size={24} />
              </div>
              <span>Posponer</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
