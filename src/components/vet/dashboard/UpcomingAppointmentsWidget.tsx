'use client'

import Link from 'next/link'
import { Calendar, Clock, PawPrint, ChevronDown } from 'lucide-react'
import { useState, useEffect, useMemo, useRef } from 'react'

export interface UpcomingAppointment {
  id: string
  appointment_date: string
  appointment_time: string
  status: string
  appointment_type: string | null
  created_at: string
  pets: {
    id: string
    name: string
    species: string
    breed: string | null
    profiles?: {
      full_name: string
    } | null
  } | null
}

export interface UpcomingAppointmentsWidgetProps {
  appointments: UpcomingAppointment[]
}

function LiveTimer({
  appointmentTime,
  appointmentDate,
  appointmentType,
  createdAt,
  status
}: {
  appointmentTime: string
  appointmentDate: string
  appointmentType: string | null
  createdAt: string
  status: string
}) {
  const [displayStr, setDisplayStr] = useState('')

  useEffect(() => {
    const getMadridNow = () => {
      const now = new Date()
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Europe/Madrid',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        second: 'numeric',
        hour12: false
      })
      const parts = formatter.formatToParts(now)
      const getPart = (type: string) => parseInt(parts.find(p => p.type === type)!.value, 10)
      return new Date(getPart('year'), getPart('month') - 1, getPart('day'), getPart('hour'), getPart('minute'), getPart('second'))
    }

    const updateTimer = () => {
      if (appointmentType === 'inmediata' && status === 'pending') {
        const createdTime = new Date(createdAt)
        const expireTime = new Date(createdTime.getTime() + 24 * 60 * 60 * 1000)
        const diffMs = expireTime.getTime() - Date.now()

        if (diffMs <= 0) {
          setDisplayStr('Expirada')
          return
        }

        const hours = Math.floor(diffMs / 3600000)
        const mins = Math.floor((diffMs % 3600000) / 60000)
        const secs = Math.floor((diffMs % 60000) / 1000)

        setDisplayStr(`${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`)
      } else {
        const madridNow = getMadridNow()
        const targetDate = new Date(`${appointmentDate}T${appointmentTime}`)
        const diffMs = targetDate.getTime() - madridNow.getTime()

        if (diffMs > 0) {
          const hours = Math.floor(diffMs / 3600000)
          const mins = Math.floor((diffMs % 3600000) / 60000)
          const secs = Math.floor((diffMs % 60000) / 1000)

          if (hours > 0) {
            setDisplayStr(`En ${hours}h ${mins}m`)
          } else if (mins > 0) {
            setDisplayStr(`En ${mins}m ${secs}s`)
          } else {
            setDisplayStr(`En ${secs}s`)
          }
        } else {
          const absDiffMs = Math.abs(diffMs)
          const mins = Math.floor(absDiffMs / 60000)

          if (mins < 30) {
            setDisplayStr(`Hace ${mins}m`)
          } else {
            setDisplayStr(appointmentTime.slice(0, 5))
          }
        }
      }
    }

    updateTimer()
    const interval = setInterval(updateTimer, 1000)
    return () => clearInterval(interval)
  }, [appointmentTime, appointmentDate, appointmentType, createdAt, status])

  return <span>{displayStr}</span>
}

export default function UpcomingAppointmentsWidget({ appointments }: UpcomingAppointmentsWidgetProps) {
  const [timeframe, setTimeframe] = useState<'hoy' | 'semana' | 'mes'>('hoy')
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const filteredAppointments = useMemo(() => {
    const now = new Date()
    const tzOffset = now.getTimezoneOffset() * 60000
    const todayIso = new Date(now.getTime() - tzOffset).toISOString().split('T')[0]
    
    return appointments.filter((appt) => {
      const apptDateStr = appt.appointment_date
      if (timeframe === 'hoy') {
        return apptDateStr === todayIso
      } else if (timeframe === 'semana') {
        const currentDay = now.getDay()
        const daysUntilSunday = currentDay === 0 ? 0 : 7 - currentDay
        const endOfWeek = new Date(now.getTime() + daysUntilSunday * 24 * 60 * 60 * 1000)
        const endOfWeekIso = new Date(endOfWeek.getTime() - tzOffset).toISOString().split('T')[0]
        return apptDateStr >= todayIso && apptDateStr <= endOfWeekIso
      } else {
        return apptDateStr >= todayIso
      }
    })
  }, [appointments, timeframe])

  const hasAppointments = filteredAppointments.length > 0

  return (
    <div className="appt-feed-card">
      <div className="appt-feed-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Calendar size={18} className="appt-feed-icon" />
          <h3 className="appt-feed-title">
            {timeframe === 'hoy' ? 'Próximas citas de hoy' : timeframe === 'semana' ? 'Citas de la semana' : 'Citas del mes'}
          </h3>
        </div>
        <div className="appt-timeframe-dropdown" ref={dropdownRef}>
          <button 
            className="appt-timeframe-trigger"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            aria-haspopup="listbox"
            aria-expanded={isDropdownOpen}
          >
            {timeframe === 'hoy' ? 'Hoy' : timeframe === 'semana' ? 'Esta semana' : 'Mes'}
            <ChevronDown size={14} className={`appt-timeframe-chevron ${isDropdownOpen ? 'open' : ''}`} />
          </button>
          
          {isDropdownOpen && (
            <ul className="appt-timeframe-menu" role="listbox">
              <li 
                role="option" 
                aria-selected={timeframe === 'hoy'}
                className={`appt-timeframe-option ${timeframe === 'hoy' ? 'selected' : ''}`}
                onClick={() => { setTimeframe('hoy'); setIsDropdownOpen(false); }}
              >
                Hoy
              </li>
              <li 
                role="option" 
                aria-selected={timeframe === 'semana'}
                className={`appt-timeframe-option ${timeframe === 'semana' ? 'selected' : ''}`}
                onClick={() => { setTimeframe('semana'); setIsDropdownOpen(false); }}
              >
                Esta semana
              </li>
              <li 
                role="option" 
                aria-selected={timeframe === 'mes'}
                className={`appt-timeframe-option ${timeframe === 'mes' ? 'selected' : ''}`}
                onClick={() => { setTimeframe('mes'); setIsDropdownOpen(false); }}
              >
                Mes
              </li>
            </ul>
          )}
        </div>
      </div>

      {!hasAppointments ? (
        <div className="appt-feed-empty">
          <Clock size={32} className="appt-feed-empty-icon" strokeWidth={1.5} />
          <p className="appt-feed-empty-text">
            {timeframe === 'hoy' ? 'No hay citas programadas para hoy' : timeframe === 'semana' ? 'No hay citas programadas esta semana' : 'No hay citas programadas este mes'}
          </p>
        </div>
      ) : (
        <ul className="appt-feed-list" role="list">
          {filteredAppointments.map(appt => {
            const petName = appt.pets?.name ?? 'Mascota'
            const ownerName = appt.pets?.profiles?.full_name ?? 'Tutor'
            const speciesLabel = appt.pets?.species === 'dog' ? 'Perro' : appt.pets?.species === 'cat' ? 'Gato' : 'Mascota'
            const breedLabel = appt.pets?.breed ? ` · ${appt.pets.breed}` : ''

            return (
              <li key={appt.id}>
                <Link href={`/vet/appointments/${appt.id}`} className={`appt-feed-item ${appt.status === 'expired' ? 'appt-feed-item--expired' : ''}`}>
                  <div className="appt-feed-item-left">
                    <div className="appt-feed-avatar">
                      <PawPrint size={14} />
                    </div>
                    <div className="appt-feed-details">
                      <p className="appt-feed-pet-name">
                        {petName} <span className="appt-feed-pet-species">({speciesLabel}{breedLabel})</span>
                      </p>
                      <p className="appt-feed-owner-name">Tutor: {ownerName}</p>
                    </div>
                  </div>
                  <div className="appt-feed-item-right">
                    <span className="appt-feed-time">
                      <LiveTimer
                        appointmentTime={appt.appointment_time}
                        appointmentDate={appt.appointment_date}
                        appointmentType={appt.appointment_type}
                        createdAt={appt.created_at}
                        status={appt.status}
                      />
                    </span>
                    <span className={`appt-feed-status appt-feed-status--${appt.status}`}>
                      {appt.status === 'confirmed' ? 'Confirmada' : appt.status === 'pending' ? 'Pendiente' : appt.status === 'expired' ? 'No Asistida' : appt.status}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <style>{`
        .appt-feed-card {
          background: var(--vp-white);
          border: 1px solid var(--vp-border);
          border-radius: 16px;
          padding: 22px 24px;
          box-shadow: var(--vp-shadow-sm);
          display: flex;
          flex-direction: column;
          gap: 16px;
          height: 100%;
        }

        .appt-feed-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }

        .appt-timeframe-dropdown {
          position: relative;
        }

        .appt-timeframe-trigger {
          display: flex;
          align-items: center;
          gap: 6px;
          font-family: var(--vp-font-body);
          font-size: 13px;
          font-weight: 600;
          color: var(--vp-brand);
          background: #f4f4f5; /* Light gray background */
          border: 1px solid var(--vp-brand);
          border-radius: 12px;
          padding: 6px 12px;
          cursor: pointer;
          transition: all var(--vp-t-fast);
        }
        
        .appt-timeframe-trigger:hover {
          background: #e4e4e7;
        }

        .appt-timeframe-chevron {
          color: #71717a; /* Gray chevron */
          transition: transform 0.2s ease;
        }
        
        .appt-timeframe-chevron.open {
          transform: rotate(180deg);
        }

        .appt-timeframe-menu {
          position: absolute;
          top: calc(100% + 6px);
          right: 0;
          width: 140px;
          background: var(--vp-white);
          border: 1px solid var(--vp-border);
          border-radius: 12px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
          padding: 6px;
          margin: 0;
          list-style: none;
          z-index: 10;
          display: flex;
          flex-direction: column;
          gap: 2px;
          animation: dropdown-in 0.2s cubic-bezier(0.16, 1, 0.3, 1);
          transform-origin: top right;
        }
        
        @keyframes dropdown-in {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }

        .appt-timeframe-option {
          padding: 8px 10px;
          font-family: var(--vp-font-body);
          font-size: 13px;
          font-weight: 500;
          color: var(--vp-ink);
          border-radius: 8px;
          cursor: pointer;
          transition: background var(--vp-t-fast), color var(--vp-t-fast);
        }

        .appt-timeframe-option:hover {
          background: var(--vp-brand-soft);
          color: var(--vp-brand);
        }

        .appt-timeframe-option.selected {
          background: var(--vp-brand);
          color: var(--vp-white);
          font-weight: 600;
        }

        .appt-feed-icon {
          color: var(--vp-brand);
        }

        .appt-feed-title {
          font-family: var(--vp-font-display);
          font-size: 15px;
          font-weight: 750;
          color: var(--vp-ink);
          margin: 0;
        }

        .appt-feed-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .appt-feed-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px;
          border: 1px solid var(--vp-border);
          border-radius: 12px;
          text-decoration: none;
          transition: border-color var(--vp-t-fast), background var(--vp-t-fast);
        }
        .appt-feed-item:hover {
          border-color: var(--vp-brand);
          background: var(--vp-brand-soft);
        }

        .appt-feed-item-left {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
          flex: 1;
        }

        .appt-feed-avatar {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: var(--vp-brand-soft);
          color: var(--vp-brand);
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .appt-feed-details {
          min-width: 0;
        }

        .appt-feed-pet-name {
          font-family: var(--vp-font-body);
          font-size: 13.5px;
          font-weight: 600;
          color: var(--vp-ink);
          margin: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .appt-feed-pet-species {
          font-size: 11px;
          font-weight: 400;
          color: var(--vp-muted);
        }

        .appt-feed-owner-name {
          font-family: var(--vp-font-body);
          font-size: 11.5px;
          color: var(--vp-muted);
          margin: 2px 0 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .appt-feed-item-right {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 4px;
          flex-shrink: 0;
        }

        .appt-feed-time {
          font-family: var(--vp-font-display);
          font-size: 14px;
          font-weight: 700;
          color: var(--vp-brand);
        }

        .appt-feed-status {
          font-family: var(--vp-font-body);
          font-size: 10px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          padding: 2px 6px;
          border-radius: 4px;
        }
        .appt-feed-status--confirmed {
          background: var(--vp-success);
          color: var(--vp-success-fg);
        }
        .appt-feed-status--pending {
          background: var(--vp-warning);
          color: var(--vp-warning-fg);
        }
        .appt-feed-status--expired {
          background: #f3f4f6;
          color: #4b5563;
          border: 1px solid var(--vp-border);
        }
        .appt-feed-item--expired {
          opacity: 0.55;
        }

        /* Empty state styling */
        .appt-feed-empty {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 12px;
          padding: 40px 10px;
          border: 1px dashed var(--vp-border);
          border-radius: 12px;
          margin: auto 0;
        }

        .appt-feed-empty-icon {
          color: var(--vp-muted);
        }

        .appt-feed-empty-text {
          font-family: var(--vp-font-body);
          font-size: 13.5px;
          color: var(--vp-muted);
          margin: 0;
          text-align: center;
        }
      `}</style>
    </div>
  )
}
