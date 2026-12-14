'use client'

import { memo } from 'react'
import { getAppointmentVisualStyle } from '@/lib/appointments/visual-style'
import type { OwnerCalendarAppointment } from '@/lib/appointments/owner-calendar'

const MAX_CHIPS_PER_CELL = 3

type Props = {
  day:            number | null
  dateStr:        string | null
  isCurrentMonth: boolean
  isToday:        boolean
  isSelected:     boolean
  /** Pre-bucketed list for THIS day. Reference is stable as long as
   *  the parent's `byDate` map is — `useMemo`-driven. */
  appointments:   readonly OwnerCalendarAppointment[]
  /** Stable across renders (parent uses useCallback). Receives the
   *  cell's `dateStr` so the parent doesn't have to bind a new arrow
   *  per cell. */
  onSelect:       (dateStr: string) => void
  now:            Date
}

/** Single cell of the monthly grid. Memoized so a state change in the
 *  parent (e.g. opening the day drawer) re-renders at most one cell:
 *  the previously selected one (isSelected flips false) and the newly
 *  selected one. The other 40 cells skip via shallow prop equality. */
function DayCellInner({
  day, dateStr, isCurrentMonth, isToday, isSelected, appointments, onSelect, now,
}: Props) {
  const handleClick = dateStr ? () => onSelect(dateStr) : undefined
  const overflow = appointments.length > MAX_CHIPS_PER_CELL ? appointments.length - MAX_CHIPS_PER_CELL : 0

  return (
    <button
      role="gridcell"
      disabled={!dateStr}
      onClick={handleClick}
      className={[
        'vp-cal-cell',
        isCurrentMonth ? '' : 'vp-cal-blank',
        isToday        ? 'is-today' : '',
        isSelected     ? 'is-selected' : '',
      ].filter(Boolean).join(' ')}
    >
      <span className="vp-cal-daynum">{day ?? ''}</span>
      <div className="vp-cal-chips-group">
        {appointments.slice(0, MAX_CHIPS_PER_CELL).map(a => {
          const v = getAppointmentVisualStyle(a, now)
          return (
            <span
              key={a.id}
              className="vp-cal-chip"
              title={`${(a.appointment_time || '').slice(0, 5)} · ${a.pets?.name ?? ''} · ${v.label}`}
              style={{
                '--vp-chip-bg': v.bg,
                '--vp-chip-color': v.color,
                '--vp-chip-border': v.border ?? 'transparent',
                '--vp-chip-dot': v.dot,
                textDecoration: v.textDecoration,
                opacity:        v.opacity,
              } as React.CSSProperties}
            >
              <span style={{
                width: 6, height: 6, borderRadius: '50%',
                background: 'var(--vp-chip-dot)',
                flexShrink: 0,
              }} />
              <span className="vp-cal-chip-text">
                {(a.appointment_time || '').slice(0, 5)} {a.pets?.name ?? ''}
              </span>
            </span>
          )
        })}
        {overflow > 0 && <span className="vp-cal-more">+{overflow} más</span>}
      </div>
    </button>
  )
}

const DayCell = memo(DayCellInner)
export default DayCell
