'use client'

import React from 'react'
import { Clock, Video, MapPin, Loader2, ChevronRight } from 'lucide-react'
import { StatusBadge } from '@/components/ui/status-badge'
import { parseSafeDate, formatDate, formatAppointmentSlot } from '@/lib/utils/date'
import type { AppointmentItemProps, DashboardAppointment } from './types'

function getVetAvatar(appt: DashboardAppointment): string | undefined {
  const vet = Array.isArray(appt.vet) ? appt.vet[0] : appt.vet
  if (vet?.avatar_url) return vet.avatar_url

  const petVet = Array.isArray(appt.pets?.assigned_vet)
    ? appt.pets.assigned_vet[0]
    : appt.pets?.assigned_vet
  return petVet?.avatar_url ?? undefined
}

function getServiceName(appt: DashboardAppointment): string {
  const service = appt.appointment_services?.[0]?.medical_services?.name
  return service || appt.reason || 'Consulta General'
}

export default function AppointmentItem({
  appointment,
  isLoading = false,
  isDisabled = false,
  onSelect,
}: AppointmentItemProps) {
  // Use parseSafeDate on clean YYYY-MM-DD date to prevent UTC timezone day shifts
  const cleanDate = (appointment.appointment_date || '').split('T')[0]
  const dateObj = parseSafeDate(cleanDate)
  const monthLabel = dateObj
    ? formatDate(dateObj, { customOptions: { month: 'short' } }).replace('.', '')
    : '--'
  const dayNumber = dateObj ? dateObj.getDate() : '--'

  const petName = appointment.pets?.name || 'Mascota'
  const serviceName = getServiceName(appointment)
  const slotFormatted = formatAppointmentSlot(cleanDate, appointment.appointment_time, {
    modality: appointment.modality,
  })
  const timeFormatted = slotFormatted || appointment.appointment_time?.substring(0, 5) || 'Por definir'
  const vetAvatarUrl = getVetAvatar(appointment)
  const isVideo = appointment.modality === 'videollamada'

  return (
    <button
      type="button"
      onClick={() => onSelect?.(appointment)}
      disabled={isLoading || isDisabled}
      aria-label={`Ver detalle de cita de ${petName} el ${dayNumber} de ${monthLabel}`}
      className={`group w-full flex items-center justify-between gap-3 p-3.5 sm:p-4 bg-white hover:bg-slate-50/80 active:scale-[0.99] rounded-2xl border border-slate-100 shadow-xs hover:shadow-sm hover:border-slate-200 transition-all text-left box-border ${
        isLoading || isDisabled ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
        {/* Date block with Vet avatar badge */}
        <div className="relative shrink-0">
          <div className="flex flex-col items-center justify-center bg-slate-50 border border-slate-200/70 rounded-xl w-12 h-12 sm:w-13 sm:h-13 shadow-xs transition-colors group-hover:bg-white group-hover:border-[var(--vp-coral)]">
            {isLoading ? (
              <Loader2 size={18} className="animate-spin text-[var(--vp-coral)]" />
            ) : (
              <>
                <span className="text-[10px] font-extrabold text-[var(--vp-coral)] uppercase tracking-wider leading-none">
                  {monthLabel}
                </span>
                <span className="text-[18px] sm:text-[19px] font-black text-slate-800 leading-none mt-1">
                  {dayNumber}
                </span>
              </>
            )}
          </div>

          {/* Optional Vet avatar overlay */}
          {vetAvatarUrl && (
            <img
              src={vetAvatarUrl}
              alt="Veterinario"
              className="absolute -bottom-1 -right-1 w-5 h-5 sm:w-5.5 sm:h-5.5 rounded-full border-2 border-white object-cover shadow-xs"
            />
          )}
        </div>

        {/* Appointment Information */}
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <h4 className="m-0 text-sm sm:text-base font-extrabold text-slate-900 truncate">
              {petName}
            </h4>
            <span className="text-slate-300 text-xs hidden sm:inline">•</span>
            <span className="text-xs sm:text-sm font-medium text-slate-600 truncate">
              {serviceName}
            </span>
          </div>

          {/* Badges strip: Time, Modality, Status */}
          <div className="flex flex-wrap items-center gap-1.5 mt-2">
            {/* Time pill */}
            <span className="inline-flex items-center gap-1 bg-slate-100/90 text-slate-700 text-[11px] font-semibold px-2 py-0.5 rounded-md">
              <Clock size={11} className="text-slate-500" />
              <span>{timeFormatted}</span>
            </span>

            {/* Modality pill */}
            {isVideo ? (
              <span className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 border border-blue-200/50 text-[11px] font-semibold px-2 py-0.5 rounded-md">
                <Video size={11} />
                <span>Video</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 bg-rose-50 text-[var(--vp-coral-dark)] border border-rose-200/60 text-[11px] font-semibold px-2 py-0.5 rounded-md">
                <MapPin size={11} />
                <span>Clínica</span>
              </span>
            )}

            {/* Status pill */}
            <StatusBadge status={appointment.status} size="xs" variant="badge" />
          </div>
        </div>
      </div>

      {/* Right chevron indicator */}
      <div className="shrink-0 pl-1 text-slate-300 group-hover:text-slate-500 group-hover:translate-x-0.5 transition-all">
        <ChevronRight size={18} />
      </div>
    </button>
  )
}
