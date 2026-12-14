import Link from 'next/link'
import { Clock, Plus } from 'lucide-react'
import PageHeader from '@/components/shared/PageHeader'

export interface HeaderGreetingProps {
  displayName: string
  greeting: string
  todayLabel: string
  todayAppointmentsCount: number
  nextAppointmentPatient?: string
  nextAppointmentTime?: string
}

export default function HeaderGreeting({
  displayName,
  greeting,
  todayLabel,
  todayAppointmentsCount,
  nextAppointmentPatient,
  nextAppointmentTime,
}: HeaderGreetingProps) {
  return (
    <div className="dash-hdr-row">
      {/* ── Left: Greeting + CTA ── */}
      <div className="dash-hdr-left">
        <PageHeader
          title={`${greeting}, ${displayName}!`}
          subtitle={todayLabel}
          className="!mb-0"
        />

        <Link href="/vet/servicios" className="dash-btn-ghost">
          <Plus size={15} strokeWidth={2.5} />
          Añadir nuevo servicio
        </Link>
      </div>

      {/* ── Right: Alert Card ── */}
      <Link href="/vet/appointments" className="dash-alert-card" aria-label="Ver todas las citas de hoy">
        <div className="dash-alert-top">
          <Clock size={16} strokeWidth={2} style={{ color: 'var(--vp-brand)', flexShrink: 0 }} />
          <span className="dash-alert-headline">
            Tienes{' '}
            <strong style={{ color: 'var(--vp-brand)' }}>
              {todayAppointmentsCount} citas
            </strong>{' '}
            programadas hoy
          </span>
        </div>

        {nextAppointmentPatient && nextAppointmentTime && (
          <div className="dash-alert-next">
            <div className="dash-alert-next-label">Próxima cita en 20 min</div>
            <div className="dash-alert-next-row">
              <span className="dash-alert-next-name">{nextAppointmentPatient}</span>
              <span className="dash-alert-next-time">{nextAppointmentTime}</span>
            </div>
          </div>
        )}
      </Link>

      <style>{`
        .dash-hdr-row {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        @media (min-width: 768px) {
          .dash-hdr-row {
            flex-direction: row;
            align-items: flex-start;
            justify-content: space-between;
          }
        }

        .dash-hdr-left {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }



        .dash-btn-ghost {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 8px 16px;
          border-radius: 10px;
          border: 1.5px solid var(--vp-brand);
          background: transparent;
          color: var(--vp-brand);
          font-family: var(--vp-font-body);
          font-size: 13px;
          font-weight: 600;
          text-decoration: none;
          cursor: pointer;
          transition: background var(--vp-t-fast), transform 0.1s;
          width: fit-content;
        }
        .dash-btn-ghost:hover {
          background: var(--vp-brand-soft);
          transform: translateY(-1px);
        }
        .dash-btn-ghost:active { transform: scale(0.97); }

        .dash-alert-card {
          background: var(--vp-white);
          border: 1px solid var(--vp-border);
          border-radius: 14px;
          padding: 14px 16px;
          box-shadow: var(--vp-shadow-sm);
          display: flex;
          flex-direction: column;
          gap: 10px;
          text-decoration: none;
          cursor: pointer;
          transition: border-color var(--vp-t-med), box-shadow var(--vp-t-med), transform var(--vp-t-fast);
          flex-shrink: 0;
          min-width: 260px;
          max-width: 320px;
        }
        .dash-alert-card:hover {
          border-color: var(--vp-brand);
          box-shadow: 0 4px 16px var(--vp-brand-soft);
          transform: translateY(-1px);
        }
        @media (max-width: 767px) {
          .dash-alert-card { max-width: 100%; min-width: 0; }
        }

        .dash-alert-top {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .dash-alert-headline {
          font-family: var(--vp-font-body);
          font-size: 13px;
          color: var(--vp-muted);
          line-height: 1.4;
        }

        .dash-alert-next {
          background: var(--vp-brand-tint);
          border-radius: 8px;
          padding: 8px 10px;
        }

        .dash-alert-next-label {
          font-family: var(--vp-font-body);
          font-size: 10px;
          font-weight: 700;
          color: var(--vp-brand);
          text-transform: uppercase;
          letter-spacing: 0.06em;
          margin-bottom: 4px;
        }

        .dash-alert-next-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .dash-alert-next-name {
          font-family: var(--vp-font-body);
          font-size: 13px;
          font-weight: 600;
          color: var(--vp-ink);
        }

        .dash-alert-next-time {
          font-family: var(--vp-font-display);
          font-size: 15px;
          font-weight: 700;
          color: var(--vp-brand);
        }
      `}</style>
    </div>
  )
}
