'use client'

import React from 'react'
import type { AgendaAppointment } from '../types'
import { todayIso, APPT_TYPE_CONFIG } from '../utils'

interface AgendaMonthViewProps {
  monthCells: (string | null)[]
  monthAppointments: AgendaAppointment[]
  currentDate: string
  onSelectDay: (cellDate: string) => void
}

const DAYS_HEADER = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

export function AgendaMonthView({
  monthCells,
  monthAppointments,
  currentDate,
  onSelectDay,
}: AgendaMonthViewProps) {
  return (
    <div className="ag-month-container" style={{ minHeight: 0, overflowY: 'auto' }}>
      <div className="ag-month-grid-header">
        {DAYS_HEADER.map((d) => (
          <div key={d} className="ag-month-grid-hdr-cell">
            {d}
          </div>
        ))}
      </div>
      <div className="ag-month-grid">
        {monthCells.map((cellDate, idx) => {
          if (!cellDate) {
            return <div key={`empty-${idx}`} className="ag-month-cell ag-month-cell--empty" />
          }
          const isToday = cellDate === todayIso()
          const isSelectedDay = cellDate === currentDate
          const dayNum = cellDate.split('-')[2]
          const cellAppts = monthAppointments.filter((a) => a.date === cellDate)

          return (
            <div
              key={cellDate}
              onClick={() => onSelectDay(cellDate)}
              className={`ag-month-cell${isToday ? ' ag-month-cell--today' : ''}${isSelectedDay ? ' ag-month-cell--selected' : ''}`}
            >
              <div className="ag-month-day-num">{dayNum}</div>
              <div className="ag-month-cell-content">
                {cellAppts.slice(0, 3).map((appt) => {
                  const typeCfg =
                    APPT_TYPE_CONFIG[appt.appointmentType] ?? APPT_TYPE_CONFIG.consultation
                  return (
                    <div
                      key={appt.id}
                      className="ag-month-appt-dot"
                      style={{ background: typeCfg.accent }}
                      title={`${appt.startTime} - ${appt.petName}`}
                    >
                      <span className="ag-month-appt-dot-text">
                        {appt.startTime} {appt.petName}
                      </span>
                    </div>
                  )
                })}
                {cellAppts.length > 3 && (
                  <div className="ag-month-more-text">+{cellAppts.length - 3} más</div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
