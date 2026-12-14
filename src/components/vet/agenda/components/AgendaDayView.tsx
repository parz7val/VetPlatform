'use client'

import React from 'react'
import { Info } from 'lucide-react'
import type { AgendaAppointment } from '../types'
import TimeGrid from '../TimeGrid'

interface AgendaDayViewProps {
  appointments: AgendaAppointment[]
  selectedId: string | null
  onSelectAppointment: (appt: AgendaAppointment) => void
}

export function AgendaDayView({
  appointments,
  selectedId,
  onSelectAppointment,
}: AgendaDayViewProps) {
  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        minHeight: 0,
      }}
    >
      {appointments.length === 0 && (
        <div className="ag-floating-warning">
          <Info size={14} style={{ color: 'var(--vp-warning-fg)' }} />
          <span>Sin consultas programadas para este día.</span>
        </div>
      )}
      <TimeGrid
        appointments={appointments}
        selectedId={selectedId}
        onSelectAppointment={onSelectAppointment}
      />
    </div>
  )
}
