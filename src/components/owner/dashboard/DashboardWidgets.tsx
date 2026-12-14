'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { ChevronDown, ChevronUp } from 'lucide-react'
import type { DashboardPet } from './PetSummaryWidget'
import SummaryWidget from './SummaryWidget'
import PetCardWidget from './PetCardWidget'
import PromoBannersWidget from './PromoBannersWidget'
import { AppointmentsWidget } from './appointments'
import QuickActionsWidget from './QuickActionsWidget'
import AppointmentDetail from '../calendar/AppointmentDetail'
import HealthTipsWidget from './HealthTipsWidget'
import type { OwnerCalendarAppointment } from '@/lib/appointments/owner-calendar'

export default function DashboardWidgets({
  pets,
  upcomingAppointments,
  profile,
}: {
  pets: DashboardPet[]
  upcomingAppointments?: any[]
  profile: { full_name: string | null; avatar_url: string | null }
}) {
  const [selectedAppt, setSelectedAppt] = useState<OwnerCalendarAppointment | null>(null)
  const [loadingAppt, setLoadingAppt] = useState<string | null>(null)
  const [isPetsCollapsed, setIsPetsCollapsed] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem('pf_fichas_medicas_collapsed')
    if (saved === 'true') {
      setIsPetsCollapsed(true)
    }
  }, [])

  const togglePetsCollapsed = () => {
    const newState = !isPetsCollapsed
    setIsPetsCollapsed(newState)
    localStorage.setItem('pf_fichas_medicas_collapsed', String(newState))
  }

  const handleSelectAppointment = async (appt: any) => {
    setLoadingAppt(appt.id)
    try {
      const res = await fetch(`/api/owner/appointments/${appt.id}`)
      if (res.ok) {
        const fullAppt = await res.json()
        setSelectedAppt(fullAppt)
      } else {
        console.error('Failed to load full appointment details')
      }
    } catch (e) {
      console.error(e)
    } finally {
      setLoadingAppt(null)
    }
  }

  return (
    <div className="flex flex-col gap-5 w-full">
      {/* 1. Header Greeting & 3-Column Metrics Card */}
      <SummaryWidget
        pets={pets}
        upcomingAppointments={upcomingAppointments}
        profile={profile}
      />

      {/* 2. Promo Banners & Health Plan Carousel */}
      <PromoBannersWidget />

      {/* 3. Fichas Médicas */}
      <section aria-label="Fichas Médicas" className="w-full">
        <div className="flex items-center justify-between mb-3 cursor-pointer" onClick={togglePetsCollapsed}>
          <div className="flex items-center gap-2">
            <h3 className="m-0 text-base sm:text-lg font-extrabold text-slate-900">Fichas Médicas</h3>
            {isPetsCollapsed ? (
              <ChevronDown size={18} className="text-slate-400" />
            ) : (
              <ChevronUp size={18} className="text-slate-400" />
            )}
          </div>

          <Link
            href="/owner/pets"
            className="text-xs font-bold text-[var(--vp-coral)] hover:text-red-600 no-underline transition-colors"
          >
            Ver todas
          </Link>
        </div>

        {!isPetsCollapsed && (
          <div className="flex flex-col gap-3">
            {pets.map(pet => (
              <PetCardWidget key={pet.id} pet={pet} />
            ))}
            {pets.length === 0 && (
              <p className="m-0 text-sm text-slate-400 py-4 text-center bg-white rounded-2xl border border-slate-100">
                No tienes mascotas registradas.
              </p>
            )}
          </div>
        )}
      </section>

      {/* 4. Acciones Rápidas */}
      <QuickActionsWidget pets={pets} />

      {/* 5. Próximas Citas (Ubicado debajo de acciones rápidas) */}
      <AppointmentsWidget
        appointments={upcomingAppointments ?? []}
        onSelectAppointment={handleSelectAppointment}
        loadingApptId={loadingAppt}
      />

      {/* 6. Tips de Salud */}
      <HealthTipsWidget pets={pets} />

      {selectedAppt && (
        <AppointmentDetail
          appointment={selectedAppt}
          onBack={() => setSelectedAppt(null)}
          onClose={() => setSelectedAppt(null)}
          userRole="owner"
        />
      )}
    </div>
  )
}

