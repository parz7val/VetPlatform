'use client'

import { useRef, useEffect } from 'react'
import type { AgendaAppointment } from './types'
import {
  HOUR_HEIGHT_PX,
  hourLabel, timeToTopPx, durationToPx, timeToDecimalHours
} from './utils'
import AppointmentBlock from './AppointmentBlock'
import { getLocalTimeString } from '@/lib/utils/time'

interface TimeGridProps {
  appointments: AgendaAppointment[]
  selectedId: string | null
  onSelectAppointment: (appt: AgendaAppointment) => void
  clinicTimeZone?: string
}

/** Returns the current minute offset from GRID_START_HOUR, or null if outside range */
export function currentTimeOffsetPx(startHour: number, endHour: number, timeZone: string = 'Europe/Madrid'): number | null {
  const now = new Date()
  const timeStr = getLocalTimeString(now, timeZone)
  const [hStr = '0', mStr = '0'] = timeStr.split(':')
  const hours = parseInt(hStr, 10) + parseInt(mStr, 10) / 60
  if (hours < startHour || hours > endHour) return null
  return (hours - startHour) * HOUR_HEIGHT_PX
}

type ApptLayout = AgendaAppointment & {
  column: number
  totalColumns: number
}

function calculateLayout(appointments: AgendaAppointment[]): ApptLayout[] {
  const sorted = [...appointments].sort((a, b) => {
    const startA = timeToDecimalHours(a.startTime)
    const startB = timeToDecimalHours(b.startTime)
    if (startA !== startB) return startA - startB
    return b.durationMinutes - a.durationMinutes
  })

  let columns: ApptLayout[][] = []
  let lastEventEnding: number | null = null
  const layouts: ApptLayout[] = []

  for (const appt of sorted) {
    const start = timeToDecimalHours(appt.startTime)
    const end = start + appt.durationMinutes / 60

    if (lastEventEnding !== null && start >= lastEventEnding) {
      const numColumns = columns.length
      columns.forEach((col, colIdx) => {
        col.forEach(e => {
          e.column = colIdx
          e.totalColumns = numColumns
          layouts.push(e)
        })
      })
      columns = []
      lastEventEnding = null
    }

    let placed = false
    for (const col of columns) {
      const lastInCol = col[col.length - 1]
      const lastEnd = timeToDecimalHours(lastInCol.startTime) + lastInCol.durationMinutes / 60
      if (start >= lastEnd) {
        col.push(appt as ApptLayout)
        placed = true
        break
      }
    }

    if (!placed) {
      columns.push([appt as ApptLayout])
    }

    lastEventEnding = Math.max(lastEventEnding ?? end, end)
  }

  if (columns.length > 0) {
    const numColumns = columns.length
    columns.forEach((col, colIdx) => {
      col.forEach(e => {
        e.column = colIdx
        e.totalColumns = numColumns
        layouts.push(e)
      })
    })
  }

  return layouts
}

export default function TimeGrid({
  appointments,
  selectedId,
  onSelectAppointment,
  clinicTimeZone = 'Europe/Madrid',
}: TimeGridProps) {
  const nowLineRef = useRef<HTMLDivElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  const startHour = 0
  const endHour = 24

  // Hardcoded vet shift (e.g., 08:00 to 19:00). In a real scenario this comes from the vet's profile.
  const shiftStartHour = 8
  const shiftEndHour = 19

  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i)
  const totalHeightPx = (endHour - startHour) * HOUR_HEIGHT_PX

  // Auto-scroll internal grid container to current time on mount without scrolling the whole page
  useEffect(() => {
    const offset = currentTimeOffsetPx(startHour, endHour, clinicTimeZone)
    if (offset !== null && scrollContainerRef.current) {
      const container = scrollContainerRef.current
      container.scrollTop = Math.max(0, offset - container.clientHeight / 2)
    }
  }, [startHour, endHour, clinicTimeZone])

  // Live-update current time indicator every minute
  useEffect(() => {
    const interval = setInterval(() => {
      const el = nowLineRef.current
      if (!el) return
      const offset = currentTimeOffsetPx(startHour, endHour, clinicTimeZone)
      if (offset !== null) {
        el.style.top = `${offset}px`
        el.style.display = 'block'
      } else {
        el.style.display = 'none'
      }
    }, 60_000)
    return () => clearInterval(interval)
  }, [startHour, endHour, clinicTimeZone])

  const nowOffset = currentTimeOffsetPx(startHour, endHour, clinicTimeZone)

  return (
    <div className="tg-wrapper">
      {/* Scrollable time grid */}
      <div ref={scrollContainerRef} className="tg-scroll" role="grid" aria-label="Grilla de citas del día">

        {/* ── Hour rows ── */}
        <div className="tg-grid" style={{ height: totalHeightPx }}>

          {/* Left: hour labels column */}
          <div className="tg-hours" style={{ height: totalHeightPx }}>
            {hours.map(h => (
              <div
                key={h}
                className="tg-hour-cell"
                style={{ height: HOUR_HEIGHT_PX }}
                role="rowheader"
                aria-label={hourLabel(h)}
              >
                <span className="tg-hour-label">
                  {h < endHour ? hourLabel(h) : ''}
                </span>
              </div>
            ))}
          </div>

          {/* Right: events area */}
          <div className="tg-events-area" style={{ height: totalHeightPx }}>
            {/* Horizontal separator lines */}
            {hours.map(h => (
              <div
                key={h}
                className="tg-row-line"
                style={{ top: (h - startHour) * HOUR_HEIGHT_PX }}
                aria-hidden="true"
              />
            ))}

            {/* Half-hour dashed lines */}
            {hours.slice(0, -1).map(h => (
              <div
                key={`${h}-half`}
                className="tg-row-line tg-row-line--half"
                style={{ top: (h - startHour) * HOUR_HEIGHT_PX + HOUR_HEIGHT_PX / 2 }}
                aria-hidden="true"
              />
            ))}

            {/* Shift Start indicator */}
            <div
              className="tg-shift-line"
              style={{ top: (shiftStartHour - startHour) * HOUR_HEIGHT_PX }}
              aria-label="Inicio de jornada"
            >
              <span className="tg-shift-label">Inicio Jornada</span>
            </div>

            {/* Shift End indicator */}
            <div
              className="tg-shift-line tg-shift-line--end"
              style={{ top: (shiftEndHour - startHour) * HOUR_HEIGHT_PX }}
              aria-label="Fin de jornada"
            >
              <span className="tg-shift-label">Fin Jornada</span>
            </div>

            {/* Current time indicator */}
            {nowOffset !== null && (
              <div
                ref={nowLineRef}
                className="tg-now-line"
                style={{ top: nowOffset }}
                role="presentation"
                aria-label="Hora actual"
              >
                <span className="tg-now-dot" />
              </div>
            )}

            {/* Appointment blocks */}
            {calculateLayout(appointments).map(appt => {
              const top    = timeToTopPx(appt.startTime)
              const height = durationToPx(appt.durationMinutes)
              const widthPerc = 100 / appt.totalColumns
              const leftPerc = appt.column * widthPerc
              return (
                <AppointmentBlock
                  key={appt.id}
                  appointment={appt}
                  topPx={top}
                  heightPx={height}
                  isSelected={selectedId === appt.id}
                  onClick={onSelectAppointment}
                  style={{
                    left: `calc(${leftPerc}% + 4px)`,
                    width: `calc(${widthPerc}% - 8px)`,
                  }}
                />
              )
            })}
          </div>
        </div>
      </div>

      <style>{`
        .tg-wrapper {
          background: var(--vp-white);
          border: 1px solid var(--vp-border);
          border-radius: 16px;
          overflow: hidden;
          box-shadow: var(--vp-shadow-sm);
          flex: 1;
          display: flex;
          flex-direction: column;
          min-height: 0;
        }

        .tg-scroll {
          overflow-y: auto;
          overflow-x: hidden;
          flex: 1;
          /* Custom scrollbar */
          scrollbar-width: thin;
          scrollbar-color: var(--vp-border) transparent;
        }
        .tg-scroll::-webkit-scrollbar { width: 5px; }
        .tg-scroll::-webkit-scrollbar-track { background: transparent; }
        .tg-scroll::-webkit-scrollbar-thumb { background: var(--vp-border); border-radius: 4px; }

        /* ── Layout ── */
        .tg-grid {
          display: flex;
          position: relative;
        }

        /* ── Hours column ── */
        .tg-hours {
          width: 54px;
          flex-shrink: 0;
          border-right: 1px solid var(--vp-border);
          background: var(--vp-white);
          position: sticky;
          left: 0;
          z-index: 2;
        }

        .tg-hour-cell {
          display: flex;
          align-items: flex-start;
          padding-top: 6px;
          padding-right: 8px;
          justify-content: flex-end;
          box-sizing: border-box;
          position: relative;
        }

        .tg-hour-label {
          font-family: var(--vp-font-body);
          font-size: 11px;
          font-weight: 500;
          color: var(--vp-muted);
          white-space: nowrap;
          line-height: 1;
        }

        /* ── Events area ── */
        .tg-events-area {
          flex: 1;
          position: relative;
          min-width: 0;
        }

        /* Separator lines */
        .tg-row-line {
          position: absolute;
          left: 0;
          right: 0;
          height: 1px;
          background: var(--vp-border);
          pointer-events: none;
        }
        .tg-row-line--half {
          background: transparent;
          border-top: 1px dashed var(--vp-border);
          height: 0;
        }

        /* ── Shift lines ── */
        .tg-shift-line {
          position: absolute;
          left: -54px;
          right: 0;
          height: 1px;
          background: var(--vp-success);
          pointer-events: none;
          z-index: 3;
          border-top: 2px solid var(--vp-success);
        }
        .tg-shift-line--end {
          background: var(--vp-danger);
          border-top: 2px solid var(--vp-danger);
        }
        .tg-shift-label {
          position: absolute;
          left: 4px;
          top: -16px;
          font-size: 10px;
          font-weight: 700;
          color: var(--vp-success);
          text-transform: uppercase;
        }
        .tg-shift-line--end .tg-shift-label {
          color: var(--vp-danger);
        }

        /* ── Current time line ── */
        .tg-now-line {
          position: absolute;
          left: -54px;
          right: 0;
          height: 2px;
          background: var(--vp-brand);
          pointer-events: none;
          z-index: 4;
          transition: top 0.5s linear;
        }

        .tg-now-dot {
          position: absolute;
          left: 48px;
          top: -4px;
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background: var(--vp-brand);
          border: 2px solid var(--vp-white);
          box-shadow: 0 0 0 2px rgba(59, 169, 156,0.25);
        }
      `}</style>
    </div>
  )
}
