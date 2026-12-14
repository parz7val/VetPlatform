'use client'

import React from 'react'
import { Calendar, Clock } from 'lucide-react'
import type { AgendaAppointment } from '../types'
import {
  todayIso,
  formatDateEs,
  speciesEmoji,
  STATUS_CONFIG,
  APPT_TYPE_CONFIG,
} from '../utils'

interface AgendaWeekViewProps {
  weekDays: string[]
  weekAppointments: AgendaAppointment[]
  selectedId: string | null
  onSelectAppointment: (appt: AgendaAppointment) => void
}

export function AgendaWeekView({
  weekDays,
  weekAppointments,
  selectedId,
  onSelectAppointment,
}: AgendaWeekViewProps) {
  return (
    <div className="ag-week-container" style={{ minHeight: 0, overflowY: 'auto' }}>
      <h3 className="ag-section-title">Consultas de la Semana</h3>
      {weekAppointments.length === 0 ? (
        <div className="ag-empty-box">
          <Calendar size={32} style={{ color: 'var(--vp-hint)', marginBottom: 8 }} />
          <p className="ag-empty-title">Semana sin consultas</p>
          <p className="ag-empty-sub">No hay citas registradas para los días de esta semana.</p>
        </div>
      ) : (
        <div className="ag-week-list">
          {weekDays.map((dateStrKey) => {
            const dayAppts = weekAppointments.filter((a) => a.date === dateStrKey)
            const isToday = dateStrKey === todayIso()
            const formattedDay = formatDateEs(dateStrKey, {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
            })

            return (
              <div
                key={dateStrKey}
                className={`ag-week-day-row${isToday ? ' ag-week-day-row--today' : ''}`}
              >
                <div className="ag-week-day-header">
                  <span className="ag-week-day-name">{formattedDay}</span>
                  {isToday && <span className="ag-today-badge">Hoy</span>}
                </div>
                <div className="ag-week-day-content">
                  {dayAppts.length === 0 ? (
                    <span className="ag-no-appts-text">Sin consultas</span>
                  ) : (
                    <div className="ag-week-appts-grid">
                      {dayAppts.map((appt) => {
                        const typeCfg =
                          APPT_TYPE_CONFIG[appt.appointmentType] ?? APPT_TYPE_CONFIG.consultation
                        const statusCfg = STATUS_CONFIG[appt.status] ?? STATUS_CONFIG.pending
                        const isSelected = selectedId === appt.id

                        return (
                          <button
                            type="button"
                            key={appt.id}
                            onClick={() => onSelectAppointment(appt)}
                            className={`ag-week-appt-card${isSelected ? ' ag-week-appt-card--selected' : ''}`}
                            style={{ borderLeftColor: typeCfg.border }}
                          >
                            <div className="ag-week-appt-time">
                              <Clock size={12} />
                              <span>{appt.startTime}</span>
                            </div>
                            <div className="ag-week-appt-details">
                              <span className="ag-week-appt-pet">
                                {speciesEmoji(appt.petSpecies)} {appt.petName}
                              </span>
                              <span className="ag-week-appt-owner">Tutor: {appt.ownerName}</span>
                            </div>
                            <span
                              className="ag-week-appt-status"
                              style={{ background: statusCfg.bg, color: statusCfg.color }}
                            >
                              {statusCfg.label}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
