'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Suspense } from 'react'
import AppointmentDetail from '@/components/owner/calendar/AppointmentDetail'
import type { OwnerCalendarAppointment } from '@/lib/appointments/owner-calendar'
import { User, ExternalLink, Video, MapPin } from 'lucide-react'

function AppointmentStandaloneClientInner({ appointment }: { appointment: OwnerCalendarAppointment }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const returnTo = searchParams.get('returnTo') || '/owner/appointments'

  const vet    = appointment.vet_profile ?? null
  const isVirtual = Boolean(appointment.is_virtual) || appointment.modality === 'virtual'

  const vetRoleLabel =
    vet?.role === 'veterinarian' ? (vet?.gender === 'female' ? 'Médica Veterinaria' : 'Médico Veterinario')
    : vet?.role === 'veterinarian'  ? 'Director Clínico' // this branch was duplicated in original code, ignoring
    : 'Veterinario'

  return (
    <div className="min-h-screen bg-vp-bg p-4 md:p-8 flex justify-center items-start">
      <div style={{ display: 'flex', flexDirection: 'row', gap: 24, width: '100%', maxWidth: 960, flexWrap: 'wrap' }}>

        {/* Columna principal: detalle de la cita */}
        <div style={{ flex: '1 1 400px' }}>
          <AppointmentDetail
            appointment={appointment}
            onBack={() => router.push(returnTo)}
            onClose={() => router.push(returnTo)}
            userRole="owner"
            isInline={true}
          />
        </div>

        {/* Columna lateral: tarjeta del veterinario (eje Single-Tenant) */}
        {vet && (
          <div style={{ flex: '1 1 300px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{
              background:   'var(--vp-white)',
              borderRadius: 16,
              border:       '1px solid var(--vp-border)',
              padding:      24,
              boxShadow:    '0 4px 12px rgba(0,0,0,0.05)',
            }}>
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
                <div style={{
                  width: 52, height: 52, borderRadius: '50%', flexShrink: 0,
                  background:    vet.avatar_url ? 'transparent' : 'var(--vp-brand-soft)',
                  color:         'var(--vp-brand)',
                  display:       'flex', alignItems: 'center', justifyContent: 'center',
                  overflow:      'hidden',
                  border:        '2px solid var(--vp-border)',
                }}>
                  {vet.avatar_url ? (
                    <img
                      src={vet.avatar_url}
                      alt={vet.full_name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <User size={24} />
                  )}
                </div>
                <div>
                  <h3 style={{ margin: 0, font: 'var(--vp-text-h3)', color: 'var(--vp-ink)' }}>
                    {vet.full_name}
                  </h3>
                  <span style={{ fontSize: 13, color: 'var(--vp-muted)' }}>{vetRoleLabel}</span>
                </div>
              </div>

              {/* Modalidad badge */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '10px 12px', borderRadius: 10,
                background: isVirtual ? 'rgba(99,102,241,.06)' : 'var(--vp-surface)',
                border: `1px solid ${isVirtual ? 'rgba(99,102,241,.2)' : 'var(--vp-border)'}`,
                marginBottom: 16,
              }}>
                {isVirtual
                  ? <Video size={14} style={{ color: '#6366f1', flexShrink: 0 }} />
                  : <MapPin size={14} style={{ color: 'var(--vp-coral)', flexShrink: 0 }} />
                }
                <span style={{ fontSize: 13, fontWeight: 600, color: isVirtual ? '#4f46e5' : 'var(--vp-ink)' }}>
                  {isVirtual ? 'Consulta virtual' : 'Consulta presencial'}
                </span>
              </div>

              {/* Enlace al perfil del vet en el directorio */}
              {appointment.vet_id && (
                <Link
                  href={`/directorio?vet=${appointment.vet_id}`}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                    width: '100%', padding: '12px',
                    background: 'var(--vp-surface)',
                    border: '1px solid var(--vp-border)', borderRadius: 10,
                    color: 'var(--vp-ink)', textDecoration: 'none',
                    fontSize: 14, fontWeight: 600,
                    transition: 'background var(--vp-t-fast)',
                  }}
                >
                  Ver perfil del veterinario <ExternalLink size={14} />
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default function AppointmentStandaloneClient({ appointment }: { appointment: OwnerCalendarAppointment }) {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Cargando cita...</div>}>
      <AppointmentStandaloneClientInner appointment={appointment} />
    </Suspense>
  )
}
