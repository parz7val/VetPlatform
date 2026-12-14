import Link from 'next/link'
import { Plus, Calendar } from 'lucide-react'

export type DayStatus = 'available' | 'unavailable'

export interface DaySlot {
  day: string
  shortDay: string
  status: DayStatus
  slots: string[]
}

export interface AvailabilityWidgetProps {
  schedule: DaySlot[]
}

export default function AvailabilityWidget({ schedule }: AvailabilityWidgetProps) {
  const hasActiveSchedule = schedule && schedule.some(day => day.status === 'available');

  if (!hasActiveSchedule) {
    return (
      <div className="avail-card avail-card--empty">
        <p className="avail-label">Tu disponibilidad esta semana</p>
        <div className="avail-empty-state">
          <div className="avail-empty-icon">
            <Calendar size={32} strokeWidth={1.5} />
          </div>
          <p className="avail-empty-text">
            Tu agenda está vacía. Los tutores no pueden reservar citas.
          </p>
          <Link href="/vet/appointments/schedule" className="avail-empty-btn">
            Configurar horario
          </Link>
        </div>

        <style>{`
          .avail-card {
            background: var(--vp-white);
            border: 1px solid var(--vp-border);
            border-radius: 16px;
            padding: 20px;
            box-shadow: var(--vp-shadow-sm);
            display: flex;
            flex-direction: column;
            gap: 14px;
            height: 100%;
            min-height: 280px;
          }

          .avail-card--empty {
            align-items: center;
            justify-content: center;
            text-align: center;
          }

          .avail-label {
            font-family: var(--vp-font-body);
            font-size: 11px;
            font-weight: 600;
            color: var(--vp-muted);
            text-transform: uppercase;
            letter-spacing: 0.07em;
            margin: 0;
            width: 100%;
          }

          .avail-empty-state {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 16px;
            margin: auto 0;
          }

          .avail-empty-icon {
            color: var(--vp-muted);
            opacity: 0.7;
          }

          .avail-empty-text {
            font-family: var(--vp-font-body);
            font-size: 13px;
            color: var(--vp-muted);
            line-height: 1.5;
            margin: 0;
            max-width: 240px;
          }

          .avail-empty-btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            font-family: var(--vp-font-body);
            font-size: 13px;
            font-weight: 600;
            color: var(--vp-white);
            background: var(--vp-brand, #3b82f6);
            border: none;
            border-radius: 10px;
            padding: 8px 16px;
            cursor: pointer;
            text-decoration: none;
            transition: opacity var(--vp-t-fast, 0.2s);
          }
          .avail-empty-btn:hover {
            opacity: 0.9;
          }
        `}</style>
      </div>
    )
  }

  return (
    <div className="avail-card">
      <p className="avail-label">Tu disponibilidad esta semana</p>

      <ul className="avail-list" role="list">
        {schedule.map((day) => {
          const isAvailable = day.status === 'available'

          return (
            <li key={day.day} className={`avail-row ${!isAvailable ? 'avail-row--off' : ''}`}>
              {/* Day name */}
              <span className="avail-day">{day.day}</span>

              {/* Slots */}
              <div className="avail-slots">
                {isAvailable ? (
                  day.slots.map(slot => (
                    <span key={slot} className="avail-slot-chip">{slot}</span>
                  ))
                ) : (
                  <span className="avail-no">No disponible</span>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      {/* CTA */}
      <Link href="/vet/appointments/schedule" className="avail-add-btn">
        <Plus size={14} strokeWidth={2.5} />
        Añadir bloque de disponibilidad
      </Link>

      <style>{`
        .avail-card {
          background: var(--vp-white);
          border: 1px solid var(--vp-border);
          border-radius: 16px;
          padding: 20px;
          box-shadow: var(--vp-shadow-sm);
          display: flex;
          flex-direction: column;
          gap: 14px;
          height: 100%;
        }

        .avail-label {
          font-family: var(--vp-font-body);
          font-size: 11px;
          font-weight: 600;
          color: var(--vp-muted);
          text-transform: uppercase;
          letter-spacing: 0.07em;
          margin: 0;
        }

        .avail-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
        }

        .avail-row {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 9px 0;
          border-bottom: 1px solid var(--vp-border);
        }
        .avail-row:last-child { border-bottom: none; }
        .avail-row--off { opacity: 0.5; }

        .avail-day {
          font-family: var(--vp-font-body);
          font-size: 13px;
          font-weight: 500;
          color: var(--vp-ink);
          min-width: 68px;
          flex-shrink: 0;
        }

        .avail-slots {
          display: flex;
          flex-wrap: wrap;
          gap: 4px;
          flex: 1;
          min-width: 0;
        }

        .avail-slot-chip {
          font-family: var(--vp-font-body);
          font-size: 11px;
          font-weight: 500;
          color: var(--vp-brand);
          background: var(--vp-brand-soft);
          border-radius: 6px;
          padding: 2px 7px;
          white-space: nowrap;
        }

        .avail-no {
          font-family: var(--vp-font-body);
          font-size: 12px;
          color: var(--vp-hint);
        }

        .avail-add-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-family: var(--vp-font-body);
          font-size: 13px;
          font-weight: 600;
          color: var(--vp-brand);
          background: transparent;
          border: none;
          cursor: pointer;
          padding: 4px 0;
          transition: opacity var(--vp-t-fast);
          text-decoration: none;
          margin-top: auto;
        }
        .avail-add-btn:hover { opacity: 0.75; }
      `}</style>
    </div>
  )
}
