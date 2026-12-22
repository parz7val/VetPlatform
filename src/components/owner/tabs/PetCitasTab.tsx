'use client'

import { Calendar, Video, MapPin } from 'lucide-react'
import VideoCallRoom from '@/components/video/VideoRoom'
import { classifyForOwner } from '@/lib/appointments/owner-classify'
import { timeToMinutes } from '@/lib/utils/time'
import { formatDate } from '@/lib/utils/date'
import type { AppointmentSummary } from '@/types'

const APPT_STATUS: Record<string, { label: string; bg: string; color: string }> = {
  pending:   { label: 'Pendiente',  bg: 'var(--vp-warning)', color: 'var(--vp-warning-fg)' },
  confirmed: { label: 'Confirmada', bg: 'var(--vp-success)', color: 'var(--vp-success-fg)' },
  cancelled: { label: 'Cancelada',  bg: 'var(--vp-danger)',  color: 'var(--vp-danger-fg)' },
  completed: { label: 'Completada', bg: 'var(--vp-info)',    color: 'var(--vp-info-fg)' },
  expired:   { label: 'Expirada',   bg: 'var(--vp-surface-muted, #f1f5f9)', color: 'var(--vp-muted, #64748b)' },
}

function PastAppointmentsList({ items }: { items: AppointmentSummary[] }) {
  if (items.length === 0) {
    return (
      <div className="mb-6">
        <p className="vp-label mb-2.5 mx-[2px]">Historial de citas</p>
        <div className="bg-vp-white rounded-2xl p-[24px_16px] text-center border border-vp-border">
          <div className="flex justify-center mb-2">
            <Calendar size={26} strokeWidth={1.5} className="text-vp-muted" />
          </div>
          <p className="text-[13px] text-vp-muted m-0">Aún no hay citas pasadas para esta mascota</p>
        </div>
      </div>
    )
  }

  return (
    <div className="mb-6">
      <p className="vp-label mb-2.5 mx-[2px]">Historial de citas</p>
      {items.map(a => {
        const baseStatus = a.status === 'confirmed' ? 'completed' : a.status
        const st = APPT_STATUS[baseStatus] ?? APPT_STATUS.completed
        return (
          <div key={a.id} className="bg-vp-white rounded-2xl p-[12px_16px] mb-2 border border-vp-border opacity-85">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[13px] font-semibold text-vp-ink">
                {formatDate((a.appointment_date || '').split('T')[0], 'medium') || (a.appointment_date || '')}
                {' · ' + (a.appointment_time || '').slice(0, 5)}
              </span>
              <span
                className="text-[11px] font-semibold px-2.5 py-0.5 rounded-[20px]"
                style={{ background: st.bg, color: st.color }}
              >
                {st.label}
              </span>
            </div>
            <p className="text-[12px] text-vp-muted m-0">
              {a.is_virtual ? 'Videollamada' : 'Presencial'}
              {a.reason ? ' · ' + a.reason : ''}
            </p>
            {a.cancellation_reason && (
              <p className="text-[11px] text-vp-danger-fg mt-1 mb-0">Motivo: {a.cancellation_reason}</p>
            )}
          </div>
        )
      })}
    </div>
  )
}

export function PetCitasTab({
  petName,
  appointments,
}: {
  petName: string
  appointments: AppointmentSummary[]
}) {
  const upcoming: AppointmentSummary[] = []
  const past: AppointmentSummary[] = []
  for (const a of appointments) {
    const statusClass = classifyForOwner(a)
    if (statusClass === 'past' || statusClass === 'expired') past.push(a)
    else upcoming.push(a)
  }

  past.sort((x, y) => {
    const dateComp = (y.appointment_date || '').localeCompare(x.appointment_date || '')
    if (dateComp !== 0) return dateComp
    return timeToMinutes(y.appointment_time) - timeToMinutes(x.appointment_time)
  })
  upcoming.sort((x, y) => {
    const dateComp = (x.appointment_date || '').localeCompare(y.appointment_date || '')
    if (dateComp !== 0) return dateComp
    return timeToMinutes(x.appointment_time) - timeToMinutes(y.appointment_time)
  })

  return (
    <>
      <PastAppointmentsList items={past} />

      <p className="vp-label mb-2.5 mx-[2px]">Mis citas</p>

      {upcoming.length > 0 && (
        <div className="mb-2.5">
          {upcoming.map(a => {
            const st = APPT_STATUS[a.status] ?? APPT_STATUS.pending
            const cleanDate = (a.appointment_date || '').split('T')[0]
            const dateLabel =
              formatDate(cleanDate, { customOptions: { weekday: 'short', day: 'numeric', month: 'short' } }) ||
              cleanDate
            const timeFormatted = (a.appointment_time || '').slice(0, 5)
            return (
              <div
                key={a.id}
                className="bg-vp-white rounded-2xl p-[14px_16px] mb-2.5 border border-vp-border shadow-[0_1px_4px_rgba(0,0,0,.05)]"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    {a.is_virtual ? (
                      <Video size={13} strokeWidth={2} style={{ color: '#6366f1' }} />
                    ) : (
                      <MapPin size={13} strokeWidth={2} style={{ color: 'var(--vp-coral)' }} />
                    )}
                    <span className="text-[13px] font-bold text-vp-ink">{dateLabel}</span>
                  </div>
                  <span
                    className="text-[11px] font-semibold px-2.5 py-0.5 rounded-[20px]"
                    style={{ background: st.bg, color: st.color }}
                  >
                    {st.label}
                  </span>
                </div>
                <p className="text-[12px] text-vp-muted m-[0_0_4px]">
                  {timeFormatted} · {a.is_virtual ? 'Videollamada' : 'Presencial'}
                </p>
                <p className="text-[13px] text-vp-ink m-[0_0_10px] leading-relaxed">{a.reason}</p>
                {a.is_virtual && a.status === 'confirmed' && (
                  <VideoCallRoom
                    appointmentId={a.id}
                    petName={petName}
                    dateLabel={`${dateLabel} · ${timeFormatted}`}
                    isVideo={a.is_virtual || a.modality === 'videollamada'}
                  />
                )}
                {a.status === 'pending' && a.is_virtual && (
                  <p className="text-[11px] text-[#6366f1] m-0">
                    El enlace de videollamada estará disponible cuando la clínica confirme la cita.
                  </p>
                )}
                {a.notes && (
                  <p className="text-[12px] text-vp-success-fg italic mt-1.5 mb-0">
                    Nota del veterinario: {a.notes}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      )}

      {appointments.length === 0 && (
        <div className="border-[1.5px] border-dashed border-vp-border-md rounded-[18px] p-[48px_24px] text-center bg-vp-white">
          <div className="flex justify-center mb-2">
            <Calendar size={28} strokeWidth={1.5} className="text-vp-muted" />
          </div>
          <p className="text-[14px] text-vp-muted m-0">Sin citas registradas</p>
        </div>
      )}
    </>
  )
}
