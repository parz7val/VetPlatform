'use client'

import { useState } from 'react'
import { ChevronRight, ChevronLeft, Calendar, Video, MapPin, CheckCircle } from 'lucide-react'
import type { OwnerCalendarAppointment } from '@/lib/appointments/owner-calendar'
import { classifyForOwner } from '@/lib/appointments/owner-classify'
import { formatDate, formatAppointmentSlot } from '@/lib/utils/date'

export default function AppointmentsRightSidebar({
  appointments,
  showPast = true,
}: {
  appointments: OwnerCalendarAppointment[]
  showPast?: boolean
}) {
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [isMobileOpen, setIsMobileOpen] = useState(false)

  const upcoming: OwnerCalendarAppointment[] = []
  const past: OwnerCalendarAppointment[] = []

  for (const a of appointments) {
    const statusClass = classifyForOwner(a)
    if (statusClass === 'past' || statusClass === 'expired') {
      past.push(a)
    } else {
      upcoming.push(a)
    }
  }

  // Ordenar próximas ascendentemente (la más pronta primero)
  upcoming.sort((a, b) => {
    const da = new Date(`${a.appointment_date}T${a.appointment_time}`)
    const db = new Date(`${b.appointment_date}T${b.appointment_time}`)
    return da.getTime() - db.getTime()
  })

  // Pasadas descendentemente (la más reciente primero)
  past.sort((a, b) => {
    const da = new Date(`${a.appointment_date}T${a.appointment_time}`)
    const db = new Date(`${b.appointment_date}T${b.appointment_time}`)
    return db.getTime() - da.getTime()
  })

  return (
    <>
      {/* Backdrop for mobile */}
      <div 
        className={`vp-sidebar-backdrop ${isMobileOpen ? 'is-open' : ''}`} 
        onClick={() => setIsMobileOpen(false)}
      />

      {/* Floating Trigger for mobile */}
      <button 
        className="vp-sidebar-mobile-trigger" 
        onClick={() => setIsMobileOpen(true)}
        aria-label="Ver lista de citas"
      >
        <Calendar size={24} />
      </button>

      <style>{`
        .vp-sidebar-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.4);
          z-index: 100;
          opacity: 0;
          pointer-events: none;
          transition: opacity 0.3s ease;
        }
        .vp-sidebar-backdrop.is-open {
          opacity: 1;
          pointer-events: auto;
        }

        .vp-sidebar-mobile-trigger {
          display: none;
        }
        @media (max-width: 767px) {
          .vp-sidebar-mobile-trigger {
            display: flex;
            position: fixed;
            bottom: 24px;
            right: 24px;
            z-index: 90;
            background: var(--vp-coral);
            color: #fff;
            border: none;
            border-radius: 50%;
            width: 56px;
            height: 56px;
            align-items: center;
            justify-content: center;
            box-shadow: 0 4px 14px rgba(59, 169, 156, 0.4);
            cursor: pointer;
            transition: transform 0.2s;
          }
          .vp-sidebar-mobile-trigger:active {
            transform: scale(0.95);
          }
        }

        .vp-sidebar-mobile-close {
          display: none;
        }
        @media (max-width: 767px) {
          .vp-sidebar-mobile-close {
            display: block;
            position: absolute;
            top: 16px;
            right: 16px;
            background: none;
            border: none;
            font-size: 20px;
            color: var(--vp-muted);
            cursor: pointer;
          }
        }

        .vp-appt-sidebar {
          background: var(--vp-surface);
          border-radius: 18px;
          display: flex;
          flex-direction: column;
          transition: width 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          overflow: hidden;
          position: relative;
        }

        /* Drawer for viewports < 768px */
        @media (max-width: 767px) {
          .vp-appt-sidebar {
            position: fixed;
            top: 0;
            right: 0;
            bottom: 0;
            width: 280px;
            z-index: 101;
            background: var(--vp-surface);
            box-shadow: -4px 0 20px rgba(0,0,0,0.15);
            border-radius: 18px 0 0 18px;
            transform: translateX(100%);
            transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
            height: 100%;
            margin-top: 0;
          }
          .vp-appt-sidebar.is-mobile-open {
            transform: translateX(0);
          }
          .vp-appt-sidebar-toggle { display: none; }
        }

        /* Inline flow for viewports 768px to 991px */
        @media (min-width: 768px) and (max-width: 991px) {
          .vp-appt-sidebar {
            width: 100%;
            margin-top: 24px;
            height: auto;
          }
          .vp-appt-sidebar-toggle { display: none; }
        }

        /* Desktop: right sidebar, fixed height, collapsible */
        @media (min-width: 992px) {
          .vp-appt-sidebar {
            width: ${isCollapsed ? '60px' : '340px'};
            min-height: calc(100vh - 140px);
            max-height: calc(100vh - 140px);
            border: 0.5px solid var(--vp-border);
          }
          .vp-appt-sidebar-toggle {
            position: absolute;
            top: 14px;
            left: 14px;
            z-index: 10;
            background: var(--vp-white);
            border: 1px solid var(--vp-border-md);
            border-radius: 8px;
            width: 32px;
            height: 32px;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            color: var(--vp-muted);
            transition: color 0.2s, border-color 0.2s;
          }
          .vp-appt-sidebar-toggle:hover {
            color: var(--vp-coral);
            border-color: var(--vp-coral);
          }
        }

        .vp-sidebar-content {
          padding: 20px;
          padding-top: 56px;
          opacity: ${isCollapsed ? 0 : 1};
          transition: opacity 0.2s;
          pointer-events: ${isCollapsed ? 'none' : 'auto'};
          white-space: nowrap;
          overflow-y: auto;
          height: 100%;
          scrollbar-width: thin;
        }

        /* En mobile reducimos el padding top ya que no hay toggle */
        @media (max-width: 991px) {
          .vp-sidebar-content { padding-top: 20px; }
        }

        .vp-sidebar-title {
          font-family: var(--vp-font-display);
          font-size: 16px;
          font-weight: 700;
          color: var(--vp-ink);
          margin: 0 0 16px;
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .vp-mini-card {
          background: var(--vp-white);
          border-radius: 12px;
          padding: 12px;
          margin-bottom: 12px;
          border: 0.5px solid var(--vp-border);
          box-shadow: 0 1px 3px rgba(0,0,0,0.04);
          white-space: normal;
        }
        .vp-mini-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 6px;
        }
        .vp-mini-date {
          font-size: 11.5px;
          font-weight: 700;
          color: var(--vp-coral);
          background: var(--vp-coral-soft);
          padding: 3px 8px;
          border-radius: 6px;
        }
        .vp-mini-pet {
          font-size: 11px;
          font-weight: 600;
          color: var(--vp-muted);
          background: var(--vp-bg);
          padding: 3px 6px;
          border-radius: 4px;
        }
        .vp-mini-reason {
          font-size: 13.5px;
          font-weight: 600;
          color: var(--vp-ink);
          margin: 0 0 6px;
          line-height: 1.3;
        }
        .vp-mini-clinic {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 12px;
          color: var(--vp-muted);
        }
        
        .vp-empty-list {
          text-align: center;
          padding: 20px 0;
          color: var(--vp-muted);
          font-size: 13px;
        }

        .vp-sidebar-section { margin-bottom: 32px; }
      `}</style>

      <aside className={`vp-appt-sidebar ${isMobileOpen ? 'is-mobile-open' : ''}`}>
        <button
          className="vp-appt-sidebar-toggle"
          onClick={() => setIsCollapsed(!isCollapsed)}
          aria-label={isCollapsed ? "Expandir lista de citas" : "Colapsar lista de citas"}
        >
          {isCollapsed ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
        </button>

        <div className="vp-sidebar-content">
          <button 
            className="vp-sidebar-mobile-close" 
            onClick={() => setIsMobileOpen(false)}
            aria-label="Cerrar panel"
          >
            ✕
          </button>

          <div className="vp-sidebar-section">
            <h3 className="vp-sidebar-title">
              <Calendar size={18} style={{ color: 'var(--vp-coral)' }} />
              Próximas citas ({upcoming.length})
            </h3>
            {upcoming.length === 0 ? (
              <div className="vp-empty-list">No hay citas próximas programadas.</div>
            ) : (
              upcoming.map(a => <MiniCard key={a.id} a={a} />)
            )}
          </div>

          {showPast && (
            <div className="vp-sidebar-section">
              <h3 className="vp-sidebar-title">
                <CheckCircle size={18} style={{ color: 'var(--vp-muted)' }} />
                Citas pasadas ({past.length})
              </h3>
              {past.length === 0 ? (
                <div className="vp-empty-list">No hay historial de citas.</div>
              ) : (
                past.map(a => <MiniCard key={a.id} a={a} />)
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  )
}

function MiniCard({ a }: { a: OwnerCalendarAppointment }) {
  const isVirtual = a.is_virtual || a.modality === 'videollamada'
  const isCancelled = a.status === 'cancelled'
  
  const cleanDate = (a.appointment_date || '').split('T')[0]
  const dateFormatted = formatDate(cleanDate, { customOptions: { day: 'numeric', month: 'short' } }) || cleanDate
  const slotFormatted = formatAppointmentSlot(cleanDate, a.appointment_time, {
    modality: a.modality,
  })
  const timeFormatted = slotFormatted || (a.appointment_time || '').slice(0, 5)
  
  let dateText = `${dateFormatted}${timeFormatted ? ` • ${timeFormatted}` : ''}`
  if (a.appointment_date === 'Ahora' || a.appointment_type === 'inmediata') {
    dateText = 'Inmediata'
  }

  return (
    <div className="vp-mini-card" style={{ opacity: isCancelled ? 0.6 : 1 }}>
      <div className="vp-mini-top">
        <span className="vp-mini-date" style={isCancelled ? { background: 'var(--vp-danger)', color: '#fff' } : {}}>
          {isCancelled ? 'Cancelada' : dateText}
        </span>
        <span className="vp-mini-pet">{a.pets?.name ?? 'Sin mascota'}</span>
      </div>
      <p className="vp-mini-reason">{a.reason || 'Sin motivo especificado'}</p>
      <p className="vp-mini-clinic">
        {isVirtual ? <Video size={13} /> : <MapPin size={13} />}
        {a.clinics?.name ?? 'Clínica no especificada'}
      </p>
    </div>
  )
}
