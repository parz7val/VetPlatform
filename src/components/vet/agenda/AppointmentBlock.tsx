'use client'

import type { AgendaAppointment } from './types'
import { APPT_TYPE_CONFIG, STATUS_CONFIG } from './utils'
import { Video } from 'lucide-react'

interface AppointmentBlockProps {
  appointment: AgendaAppointment
  topPx: number
  heightPx: number
  isSelected: boolean
  onClick: (appt: AgendaAppointment) => void
  style?: React.CSSProperties
}

export default function AppointmentBlock({
  appointment,
  topPx,
  heightPx,
  isSelected,
  onClick,
  style = {},
}: AppointmentBlockProps) {
  const typeCfg   = APPT_TYPE_CONFIG[appointment.appointmentType] ?? APPT_TYPE_CONFIG.consultation
  const statusCfg = STATUS_CONFIG[appointment.status] ?? STATUS_CONFIG.pending
  
  const endHour = new Date(new Date(`2000-01-01T${appointment.startTime}`).getTime() + appointment.durationMinutes * 60000).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
  const isVideo = appointment.appointmentType === 'inmediata' || appointment.isVirtual
  const modalitySuffix = appointment.appointmentType === 'inmediata' ? 'inmediata' : 'programada'

  return (
    <button
      className={`appt-block${isSelected ? ' appt-block--selected' : ''}`}
      style={{
        ...style,
        top:    `${topPx}px`,
        height: `${Math.max(heightPx, 30)}px`,
        background: appointment.isVirtual ? 'rgba(139, 92, 246, 0.08)' : typeCfg.bg,
        borderLeftColor: isSelected ? 'var(--vp-brand)' : (appointment.isVirtual ? '#8b5cf6' : typeCfg.border),
        opacity: appointment.status === 'expired' ? 0.55 : 1,
      }}
      onClick={() => onClick(appointment)}
      aria-label={`Cita de ${appointment.petName} a las ${appointment.startTime}`}
      aria-pressed={isSelected}
    >
      {/* Status dot (optional, keeping it since it's useful but we can hide if not in mockup) */}
      <span
        className="appt-block-dot"
        style={{ background: statusCfg.color, flexShrink: 0, marginTop: 4, display: 'none' }}
        title={statusCfg.label}
      />

      <div className="appt-block-body" style={{ display: 'flex', flexDirection: 'column', gap: 2, width: '100%', overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, color: 'var(--vp-ink)', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          <strong style={{ color: appointment.isVirtual ? '#8b5cf6' : typeCfg.accent }}>
            {appointment.startTime} - {endHour}
          </strong>
          <span style={{ color: 'var(--vp-ink)', fontWeight: 700, marginLeft: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {appointment.petName}
          </span>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: 'var(--vp-ink)', opacity: 0.85, fontWeight: 500, whiteSpace: 'nowrap' }}>
            {isVideo && <Video size={12} strokeWidth={2.5} style={{ color: appointment.isVirtual ? '#8b5cf6' : typeCfg.accent }} />}
            <span style={{ color: appointment.isVirtual ? '#8b5cf6' : typeCfg.accent }}>
              {appointment.isVirtual ? `Videollamada ${modalitySuffix}` : `${typeCfg.label} presencial ${modalitySuffix}`}
            </span>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 4, background: statusCfg.bg, color: statusCfg.color, textTransform: 'uppercase' }}>
              {statusCfg.label}
            </span>
            {appointment.appointmentType === 'inmediata' && (
              <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 4, background: 'rgba(239, 68, 68, 0.15)', color: '#dc2626', textTransform: 'uppercase' }}>
                Urgencia Alta
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Right-edge indicator for selected */}
      {isSelected && <span className="appt-block-sel-mark" />}

      <style>{`
        .appt-block {
          position: absolute;
          left: 4px;
          right: 4px;
          border-radius: 10px;
          border: 1px solid transparent;
          border-left-width: 3px;
          padding: 5px 8px;
          cursor: pointer;
          text-align: left;
          display: flex;
          align-items: flex-start;
          gap: 6px;
          overflow: hidden;
          transition: box-shadow var(--vp-t-fast), transform var(--vp-t-fast), border-color var(--vp-t-fast);
          box-shadow: 0 1px 3px rgba(0,0,0,0.04);
          z-index: 1;
        }
        .appt-block:hover {
          box-shadow: 0 4px 12px rgba(0,0,0,0.10);
          transform: scale(1.012);
          z-index: 2;
        }
        .appt-block--selected {
          box-shadow: 0 0 0 2px var(--vp-brand);
          z-index: 3;
        }

        .appt-block-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          flex-shrink: 0;
          margin-top: 4px;
        }

        .appt-block-short {
          font-family: var(--vp-font-body);
          font-size: 11px;
          color: var(--vp-ink);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          flex: 1;
          line-height: 1.3;
        }

        .appt-block-body {
          display: flex;
          flex-direction: column;
          gap: 2px;
          flex: 1;
          min-width: 0;
          overflow: hidden;
        }

        .appt-block-name {
          font-family: var(--vp-font-display);
          font-size: 12.5px;
          font-weight: 700;
          line-height: 1.2;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .appt-block-meta {
          font-family: var(--vp-font-body);
          font-size: 11px;
          color: var(--vp-muted);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .appt-block-reason {
          font-family: var(--vp-font-body);
          font-size: 10.5px;
          color: var(--vp-muted);
          overflow: hidden;
          text-overflow: ellipsis;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          line-height: 1.3;
        }

        .appt-block-sel-mark {
          position: absolute;
          right: 6px;
          top: 50%;
          transform: translateY(-50%);
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: var(--vp-brand);
        }
      `}</style>
    </button>
  )
}
