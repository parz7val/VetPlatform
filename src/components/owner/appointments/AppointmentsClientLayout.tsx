'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CalendarDays, CheckCircle2 } from 'lucide-react'
import type { OwnerCalendarAppointment } from '@/lib/appointments/owner-calendar'
import { APPOINTMENTS_LAYOUT_CSS } from './appointmentsLayoutStyles'
import { OwnerAppointmentCard } from './OwnerAppointmentCard'
import { VpSelect } from '@/components/shared/VpSelect'

export default function AppointmentsClientLayout({
  appointments,
  serverNow,
}: {
  appointments: OwnerCalendarAppointment[]
  serverNow?: string
}) {
  const now = serverNow ? new Date(serverNow) : new Date()
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past'>('upcoming')
  const [selectedPet, setSelectedPet] = useState<string>('all')

  const upcomingList = appointments.filter(a => a.dynamicStatus === 'upcoming')
  const past = appointments.filter(a => a.dynamicStatus === 'past' || a.dynamicStatus === 'expired')

  upcomingList.sort((a, b) => {
    const da = new Date(`${a.appointment_date}T${a.appointment_time}`)
    const db = new Date(`${b.appointment_date}T${b.appointment_time}`)
    return da.getTime() - db.getTime()
  })

  past.sort((a, b) => {
    const da = new Date(`${a.appointment_date}T${a.appointment_time}`)
    const db = new Date(`${b.appointment_date}T${b.appointment_time}`)
    return db.getTime() - da.getTime()
  })

  const pets = Array.from(
    new Map(
      past
        .map(a => a.pets)
        .filter((p): p is { name: string; species: string } => Boolean(p?.name))
        .map(p => [p.name, p]),
    ).values(),
  )

  const filteredPast = past.filter(a => selectedPet === 'all' || a.pets?.name === selectedPet)

  return (
    <div>
      <div className="appt-tabs" role="tablist">
        <button
          role="tab"
          aria-selected={activeTab === 'upcoming'}
          className={`appt-tab-btn ${activeTab === 'upcoming' ? 'active' : ''}`}
          onClick={() => setActiveTab('upcoming')}
        >
          <CalendarDays size={14} />
          Próximas citas ({upcomingList.length})
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'past'}
          className={`appt-tab-btn ${activeTab === 'past' ? 'active' : ''}`}
          onClick={() => setActiveTab('past')}
        >
          <CheckCircle2 size={14} />
          Citas pasadas ({past.length})
        </button>
      </div>

      <style>{APPOINTMENTS_LAYOUT_CSS}</style>

      {activeTab === 'upcoming' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 840, margin: '0 auto', width: '100%' }}>
          {upcomingList.length > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 8, gap: 12 }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--vp-ink)', margin: '0 0 2px' }}>
                  {upcomingList.length} {upcomingList.length === 1 ? 'cita próxima' : 'citas próximas'}
                </h2>
                <p style={{ fontSize: 13, color: 'var(--vp-muted)', margin: 0 }}>
                  Listas para ser atendidas
                </p>
              </div>
            </div>
          )}

          {upcomingList.length === 0 ? (
            <div className="qs-empty-card">
              <div className="qs-empty-icon-wrapper">
                <CalendarDays size={32} color="var(--vp-coral)" />
              </div>
              <h3 className="qs-empty-title">No tienes ninguna cita próximamente</h3>
              <p className="qs-empty-desc">
                Pide cita en uno de nuestros centros o realiza la consulta a distancia con una videollamada o por teléfono
              </p>
              <Link href="/owner/appointments/book" className="qs-empty-btn" style={{ textDecoration: 'none' }}>
                Pedir cita
              </Link>
            </div>
          ) : (
            upcomingList.map(a => (
              <OwnerAppointmentCard key={a.id} appointment={a} variant="upcoming" now={now} />
            ))
          )}

          {upcomingList.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <Link
                href="/owner/appointments/book"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '100%',
                  background: '#f8fafc',
                  border: '1px dashed #cbd5e1',
                  padding: '20px',
                  borderRadius: 16,
                  color: '#475569',
                  fontSize: 15,
                  fontWeight: 600,
                  textDecoration: 'none',
                  transition: 'all 0.2s',
                  boxSizing: 'border-box',
                }}
              >
                + Pedir otra cita
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 840, margin: '0 auto', width: '100%' }}>
          <div className="qs-info-box">
            <div className="qs-info-icon">i</div>
            <div className="qs-info-text">
              Solo estarán visibles las citas realizadas por ti en VetPlatform de los últimos 8 meses
            </div>
          </div>

          <div className="qs-filters-container">
            <div className="qs-filter-group">
              <span className="qs-filter-label">Filtrar por Mascota</span>
              <div className="min-w-[200px]">
                <VpSelect
                  value={selectedPet}
                  onChange={setSelectedPet}
                  size="sm"
                  options={[
                    { value: 'all', label: 'Todas las mascotas' },
                    ...pets.map(p => ({ value: p.name, label: p.name })),
                  ]}
                />
              </div>
            </div>
          </div>

          <div className="appt-past-timeline">
            {filteredPast.length === 0 ? (
              <p style={{ color: 'var(--vp-muted)', paddingLeft: 14 }}>
                No hay historial de citas pasadas que coincida con los filtros.
              </p>
            ) : (
              filteredPast.map(a => (
                <OwnerAppointmentCard key={a.id} appointment={a} variant="past" now={now} />
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
