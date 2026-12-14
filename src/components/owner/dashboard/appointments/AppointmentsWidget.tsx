'use client'

import React from 'react'
import Link from 'next/link'
import { Calendar } from 'lucide-react'
import type { AppointmentsWidgetProps } from './types'
import AppointmentItem from './AppointmentItem'
import AppointmentsEmptyState from './AppointmentsEmptyState'

export default function AppointmentsWidget({
  appointments = [],
  onSelectAppointment,
  loadingApptId,
  onNewAppointment,
}: AppointmentsWidgetProps) {
  const hasAppointments = appointments && appointments.length > 0

  return (
    <section aria-label="Próximas Citas" className="w-full flex flex-col gap-3">
      {/* Header bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <h3 className="m-0 text-base sm:text-lg font-extrabold text-slate-900">
            Próximas Citas
          </h3>
          {hasAppointments && (
            <span className="inline-flex items-center justify-center bg-[var(--vp-coral-soft)] text-[var(--vp-coral)] text-[11px] font-extrabold px-2 py-0.5 rounded-full">
              {appointments.length} {appointments.length === 1 ? 'cita' : 'citas'}
            </span>
          )}
        </div>

        <Link
          href="/owner/appointments"
          className="inline-flex items-center gap-1 text-xs font-bold text-[var(--vp-coral)] hover:text-[var(--vp-coral-dark)] no-underline transition-colors"
        >
          <Calendar size={13} strokeWidth={2.2} />
          <span>Ver calendario</span>
        </Link>
      </div>

      {/* Content list or empty state */}
      {hasAppointments ? (
        <div className="flex flex-col gap-2.5 w-full">
          {appointments.map((appt) => (
            <AppointmentItem
              key={appt.id}
              appointment={appt}
              isLoading={loadingApptId === appt.id}
              isDisabled={!!loadingApptId}
              onSelect={onSelectAppointment}
            />
          ))}
        </div>
      ) : (
        <AppointmentsEmptyState onNewAppointment={onNewAppointment} />
      )}
    </section>
  )
}
