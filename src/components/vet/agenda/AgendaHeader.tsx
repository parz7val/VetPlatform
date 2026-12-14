'use client'

import { ChevronLeft, ChevronRight, Plus, Calendar } from 'lucide-react'
import type { AgendaView } from './types'
import { formatDateEs, todayIso, shiftDate } from './utils'
import { formatDate } from '@/lib/utils/date'

interface AgendaHeaderProps {
  view: AgendaView
  currentDate: string          // "YYYY-MM-DD" for day/week views
  onViewChange: (v: AgendaView) => void
  onDateChange: (date: string) => void
  onNewAppointment: () => void
}

const VIEW_TABS: { key: AgendaView; label: string }[] = [
  { key: 'day',   label: 'Día'    },
  { key: 'week',  label: 'Semana' },
  { key: 'month', label: 'Mes'    },
]

/** Human-readable label for the current navigation position */
function periodLabel(view: AgendaView, date: string): string {
  if (view === 'day') {
    return formatDateEs(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  }
  if (view === 'week') {
    const end = shiftDate(date, 6)
    const startFmt = formatDate(date, 'medium')
    const endFmt   = formatDate(end, 'medium')
    return `${startFmt} – ${endFmt}`
  }
  // month
  return formatDate(date, 'month-year')
}

/** How many days to jump per view */
const NAV_STEP: Record<AgendaView, number> = { day: 1, week: 7, month: 30 }

export default function AgendaHeader({
  view,
  currentDate,
  onViewChange,
  onDateChange,
  onNewAppointment,
}: AgendaHeaderProps) {
  const goBack    = () => onDateChange(shiftDate(currentDate, -NAV_STEP[view]))
  const goForward = () => onDateChange(shiftDate(currentDate, +NAV_STEP[view]))
  const goToday   = () => onDateChange(todayIso())

  return (
    <div className="ag-hdr">

      {/* ── Row 1: Title + View tabs (left) / Actions (right) ── */}
      <div className="ag-hdr-top">

        {/* Left: Title + view switcher */}
        <div className="ag-hdr-left">
          <div className="ag-title-row">
            <Calendar size={20} strokeWidth={2} style={{ color: 'var(--vp-brand)', flexShrink: 0 }} />
            <h1 className="ag-title">Agenda</h1>
          </div>

          {/* View tabs */}
          <div className="ag-view-tabs" role="tablist" aria-label="Cambiar vista de agenda">
            {VIEW_TABS.map(tab => (
              <button
                key={tab.key}
                role="tab"
                aria-selected={view === tab.key}
                className={`ag-view-tab${view === tab.key ? ' ag-view-tab--active' : ''}`}
                onClick={() => onViewChange(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Hoy + Nueva cita */}
        <div className="ag-hdr-actions">
          <button className="ag-btn-today" onClick={goToday} aria-label="Ir a hoy">
            Hoy
          </button>
          <button
            id="btn-nueva-cita"
            className="ag-btn-primary"
            onClick={onNewAppointment}
            aria-label="Crear nueva cita"
          >
            <Plus size={15} strokeWidth={2.5} />
            Nueva cita
          </button>
        </div>
      </div>

      {/* ── Row 2: Nav arrows + period label ── */}
      <div className="ag-hdr-nav">
        <button
          className="ag-nav-arrow"
          onClick={goBack}
          aria-label="Período anterior"
        >
          <ChevronLeft size={16} strokeWidth={2} />
        </button>

        <span className="ag-period-label" aria-live="polite">
          {periodLabel(view, currentDate)}
        </span>

        <button
          className="ag-nav-arrow"
          onClick={goForward}
          aria-label="Período siguiente"
        >
          <ChevronRight size={16} strokeWidth={2} />
        </button>
      </div>

      <style>{`
        .ag-hdr {
          display: flex;
          flex-direction: column;
          gap: 12px;
          background: var(--vp-white);
          border: 1px solid var(--vp-border);
          border-radius: 16px;
          padding: 16px 20px;
          box-shadow: var(--vp-shadow-sm);
        }

        /* ── Top row ── */
        .ag-hdr-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
        }

        .ag-hdr-left {
          display: flex;
          align-items: center;
          gap: 16px;
          flex-wrap: wrap;
        }

        .ag-title-row {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .ag-title {
          font-family: var(--vp-font-display);
          font-size: 24px;
          font-weight: 700;
          color: var(--vp-ink);
          margin: 0;
          letter-spacing: -0.025em;
        }

        /* ── View tabs ── */
        .ag-view-tabs {
          display: flex;
          background: var(--vp-bg);
          border: 1px solid var(--vp-border);
          border-radius: 10px;
          padding: 3px;
          gap: 2px;
        }

        .ag-view-tab {
          padding: 5px 14px;
          border-radius: 8px;
          border: none;
          font-family: var(--vp-font-body);
          font-size: 12.5px;
          font-weight: 500;
          color: var(--vp-muted);
          background: transparent;
          cursor: pointer;
          transition: background var(--vp-t-fast), color var(--vp-t-fast);
          white-space: nowrap;
        }
        .ag-view-tab:hover:not(.ag-view-tab--active) {
          background: var(--vp-white);
          color: var(--vp-ink);
        }
        .ag-view-tab--active {
          background: var(--vp-brand);
          color: #fff;
          font-weight: 600;
          box-shadow: 0 1px 4px rgba(59, 169, 156, 0.35);
        }

        /* ── Action buttons ── */
        .ag-hdr-actions {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
        }

        .ag-btn-today {
          padding: 7px 14px;
          border-radius: 9px;
          border: 1.5px solid var(--vp-border-md);
          background: var(--vp-white);
          font-family: var(--vp-font-body);
          font-size: 13px;
          font-weight: 600;
          color: var(--vp-ink);
          cursor: pointer;
          transition: border-color var(--vp-t-fast), background var(--vp-t-fast);
          white-space: nowrap;
        }
        .ag-btn-today:hover {
          border-color: var(--vp-brand);
          background: var(--vp-brand-soft);
          color: var(--vp-brand);
        }

        .ag-btn-primary {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 8px 16px;
          border-radius: 10px;
          border: none;
          background: var(--vp-brand);
          color: #fff;
          font-family: var(--vp-font-body);
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: background var(--vp-t-fast), transform 0.1s;
          white-space: nowrap;
          box-shadow: 0 2px 8px rgba(59, 169, 156, 0.3);
        }
        .ag-btn-primary:hover { background: var(--vp-brand-dark); transform: translateY(-1px); }
        .ag-btn-primary:active { transform: scale(0.97); }

        /* ── Nav row ── */
        .ag-hdr-nav {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .ag-nav-arrow {
          width: 30px;
          height: 30px;
          border-radius: 8px;
          border: 1px solid var(--vp-border);
          background: var(--vp-white);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          color: var(--vp-ink);
          flex-shrink: 0;
          transition: border-color var(--vp-t-fast), background var(--vp-t-fast);
        }
        .ag-nav-arrow:hover {
          border-color: var(--vp-brand);
          background: var(--vp-brand-soft);
          color: var(--vp-brand);
        }

        .ag-period-label {
          font-family: var(--vp-font-display);
          font-size: 15px;
          font-weight: 600;
          color: var(--vp-ink);
          letter-spacing: -0.01em;
          text-transform: capitalize;
          flex: 1;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        @media (max-width: 640px) {
          .ag-hdr-top { flex-direction: column; align-items: flex-start; }
          .ag-hdr-actions { width: 100%; }
          .ag-btn-today { flex: 1; text-align: center; }
          .ag-btn-primary { flex: 2; justify-content: center; }
        }
      `}</style>
    </div>
  )
}
