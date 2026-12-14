'use client'

import { useEffect, useState } from 'react'
import { X, Clock, Video, MapPin, ChevronRight } from 'lucide-react'
import type { OwnerCalendarAppointment } from '@/lib/appointments/owner-calendar'
import { getAppointmentVisualStyle } from '@/lib/appointments/visual-style'
import { formatDate } from '@/lib/utils/date'
import AppointmentDetail from './AppointmentDetail'

function formatHeader(dateStr: string): string {
  return formatDate(dateStr, 'full')
}

/** Bottom-sheet on mobile, side-drawer on desktop. Lists every cita on
 *  the picked day and lets the owner drill into details + actions. */
export default function DayDrawer({
  dateStr, appointments, onClose, userRole = 'owner', now
}: {
  dateStr:      string
  appointments: OwnerCalendarAppointment[]
  onClose:      () => void
  userRole?:    'owner' | 'vet'
  now:          Date
}) {
  const [open, setOpen] = useState<OwnerCalendarAppointment | null>(null)

  // Close drawer on Escape; lock body scroll while open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (open) setOpen(null)
      else      onClose()
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose, open])

  return (
    <>
      <style>{`
        .vp-day-back { position:fixed; inset:0; z-index:80; background:rgba(0,0,0,.45); animation:vp-fade .15s ease-out; }
        .vp-day-panel {
          position:fixed; z-index:81; background:var(--vp-white);
          display:flex; flex-direction:column; box-shadow:-8px 0 32px rgba(0,0,0,.18);
        }
        @media (max-width: 767px) {
          .vp-day-panel { left:0; right:0; bottom:0; max-height:88vh; border-radius:18px 18px 0 0; animation:vp-slide-up .22s cubic-bezier(.22,1,.36,1) both; padding-bottom:env(safe-area-inset-bottom,0px); }
        }
        @media (min-width: 768px) {
          .vp-day-panel { top:0; bottom:0; right:0; width:420px; animation:vp-slide-left .22s cubic-bezier(.22,1,.36,1) both; }
        }
        @keyframes vp-fade { from{opacity:0} to{opacity:1} }
        @keyframes vp-slide-up { from{transform:translateY(20px); opacity:.4} to{transform:none; opacity:1} }
        @keyframes vp-slide-left { from{transform:translateX(20px); opacity:.4} to{transform:none; opacity:1} }

        .vp-day-row {
          display:flex; align-items:center; gap:12px;
          padding:12px 14px; border:1px solid var(--vp-border);
          border-radius:14px; margin-bottom:8px; cursor:pointer;
          background:var(--vp-white); text-align:left; width:100%;
          font-family:inherit; transition:border-color .12s, box-shadow .12s;
        }
        .vp-day-row:hover { border-color:var(--vp-coral); box-shadow:0 2px 12px var(--vp-coral-soft); }
      `}</style>

      <div className="vp-day-back" onClick={onClose} />

      <div className="vp-day-panel" role="dialog" aria-label={`Citas del ${formatHeader(dateStr)}`}>
        <header style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '16px 18px', borderBottom: '1px solid var(--vp-border)',
        }}>
          <div style={{ minWidth: 0 }}>
            <p style={{ font: 'var(--vp-text-label)', color: 'var(--vp-muted)', textTransform: 'uppercase', letterSpacing: '.06em', margin: 0, fontSize: 11 }}>
              {appointments.length === 0
                ? 'Sin citas'
                : `${appointments.length} cita${appointments.length !== 1 ? 's' : ''}`}
            </p>
            <h2 style={{ margin: '2px 0 0', fontSize: 16, fontWeight: 700, color: 'var(--vp-ink)', textTransform: 'capitalize' }}>
              {formatHeader(dateStr)}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            style={{
              width: 32, height: 32, borderRadius: 10, border: '1px solid var(--vp-border)',
              background: 'var(--vp-white)', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--vp-muted)',
            }}
          >
            <X size={16} />
          </button>
        </header>

        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 14px 20px' }}>
          {appointments.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '32px 20px' }}>
              <p style={{ fontSize: 13, color: 'var(--vp-muted)', margin: 0 }}>
                No tienes citas programadas para este día.
              </p>
            </div>
          ) : (
            appointments.map(a => {
              const v = getAppointmentVisualStyle(a, now)
              const isCancelled = v.kind === 'cancelled'
              return (
                <button
                  key={a.id}
                  type="button"
                  className="vp-day-row"
                  onClick={() => setOpen(a)}
                  style={{ opacity: v.opacity }}
                >
                  <div style={{
                    width: 44, height: 44, borderRadius: 12, flexShrink: 0,
                    background: a.is_virtual ? '#eef2ff' : 'var(--vp-coral-soft)',
                    color:      a.is_virtual ? '#4338ca' : 'var(--vp-coral)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    {a.is_virtual ? <Video size={17} /> : <MapPin size={17} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                      <Clock size={11} style={{ color: 'var(--vp-muted)', flexShrink: 0 }} />
                      <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--vp-ink)' }}>
                        {(a.appointment_time || '').slice(0, 5)}
                      </span>
                      <span style={{
                        fontSize: 10, fontWeight: 700, padding: '1px 7px', borderRadius: 999,
                        background: v.bg, color: v.color, marginLeft: 'auto',
                        border: v.border ? `1px solid ${v.border}` : undefined,
                      }}>
                        {v.label}
                      </span>
                    </div>
                    <p style={{
                      margin: 0, fontSize: 13.5, fontWeight: 600, color: 'var(--vp-ink)',
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      textDecoration: isCancelled ? 'line-through' : 'none',
                    }}>
                      {a.pets?.name ?? 'Mascota'} · {a.clinics?.name ?? 'Clínica'}
                    </p>
                    {a.reason && (
                      <p style={{ margin: '1px 0 0', fontSize: 11.5, color: 'var(--vp-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {a.reason}
                      </p>
                    )}
                  </div>
                  <ChevronRight size={16} style={{ color: 'var(--vp-hint)', flexShrink: 0 }} />
                </button>
              )
            })
          )}
        </div>
      </div>

      {open && (
        <AppointmentDetail
          appointment={open}
          onBack={() => setOpen(null)}
          onClose={onClose}
          userRole={userRole}
        />
      )}
    </>
  )
}
