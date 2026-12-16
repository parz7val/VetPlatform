'use client'

import Link from 'next/link'
import { Building2, ChevronRight } from 'lucide-react'
import type { OwnerCalendarAppointment } from '@/lib/appointments/owner-calendar'
import { getAppointmentVisualStyle } from '@/lib/appointments/visual-style'
import { formatTimeRange } from './appointmentsLayoutStyles'

interface OwnerAppointmentCardProps {
  appointment: OwnerCalendarAppointment
  variant: 'upcoming' | 'past'
  now: Date
}

export function OwnerAppointmentCard({
  appointment: a,
  variant,
  now,
}: OwnerAppointmentCardProps) {
  const isVirtual = a.is_virtual || a.modality === 'videollamada'
  const isCancelled = a.status === 'cancelled'
  const d = new Date(`${a.appointment_date}T${a.appointment_time}`)
  const dateText =
    variant === 'upcoming'
      ? d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
      : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
  const timeRange = formatTimeRange(a.appointment_time, a.duration)
  const durationLabel = a.duration ? ` (${a.duration} min)` : ' (30 min)'
  const visual = getAppointmentVisualStyle(a, now)

  const cardOpacity = variant === 'upcoming' ? (isCancelled ? 0.75 : 1) : visual.opacity

  return (
    <div className="qs-card" style={{ opacity: cardOpacity }}>
      <div className="qs-card-header">
        <div className="qs-card-header-left">
          <div className="qs-hospital-icon" style={variant === 'past' ? { opacity: isCancelled ? 0.6 : 1 } : undefined}>
            <Building2 size={24} />
          </div>
          <div>
            <div
              className="qs-date-text"
              style={
                variant === 'upcoming'
                  ? { textTransform: 'capitalize' }
                  : { color: isCancelled ? '#6b7280' : '#1f2937' }
              }
            >
              {dateText}
            </div>
            <div className="qs-modality-text">
              {isVirtual ? 'Videollamada' : 'Cita presencial'} • {timeRange}{durationLabel}
            </div>
          </div>
        </div>

        <span
          className="qs-status-badge"
          style={{
            background: visual.bg,
            color: visual.color,
            border: visual.border ? `1px solid ${visual.border}` : undefined,
          }}
        >
          {visual.label}
        </span>
      </div>

      <hr className="qs-card-divider" />

      <div className="qs-card-details">
        <div
          className="qs-specialty"
          style={variant === 'past' ? { color: isCancelled ? '#9ca3af' : 'var(--vp-coral)' } : undefined}
        >
          {a.reason || 'Consulta General'}
        </div>
        <div
          className="qs-clinic-name"
          style={variant === 'past' ? { color: isCancelled ? '#4b5563' : '#111827' } : undefined}
        >
          {a.clinics?.name || 'Clínica VetPlatform'}
        </div>
        <div className="qs-doctor-name">
          {a.vet_profile?.full_name ? `Dr(a). ${a.vet_profile.full_name}` : 'Veterinario no asignado'}
        </div>
        <div className="qs-pet-name">
          <strong>Mascota:</strong> {a.pets?.name || 'Sin mascota'}
        </div>

        {variant === 'upcoming' && a.conversationId && (
          <Link
            href={`/owner/messages/${a.conversationId}`}
            style={{
              background: '#f3f4f6',
              color: '#1f2937',
              marginTop: 10,
              width: '100%',
              borderRadius: 12,
              padding: '10px 14px',
              fontSize: 13.5,
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontWeight: 500,
            }}
          >
            💬 Ir al chat de la consulta
          </Link>
        )}

        {variant === 'past' && a.notes && (
          <div style={{ marginTop: 8, fontSize: 13, color: '#4b5563', background: '#f9fafb', padding: '8px 12px', borderRadius: 8 }}>
            <strong>Resumen:</strong> {a.notes}
          </div>
        )}

        {variant === 'past' && a.cancellation_reason && (
          <div style={{ marginTop: 8, fontSize: 13, color: '#dc2626', background: '#fef2f2', padding: '8px 12px', borderRadius: 8 }}>
            <strong>Motivo de cancelación:</strong> {a.cancellation_reason}
          </div>
        )}
      </div>

      <Link
        href={`/owner/appointments/${a.id}`}
        className="qs-card-footer"
        style={{ textDecoration: 'none', cursor: variant === 'past' ? 'pointer' : undefined }}
      >
        <span className="qs-footer-text">Ver detalle</span>
        <div className="qs-footer-arrow">
          <ChevronRight size={14} strokeWidth={2.5} />
        </div>
      </Link>
    </div>
  )
}
