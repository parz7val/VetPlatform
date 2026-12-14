import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getActiveCachedVetServices } from '@/lib/cache/servicesCatalogCache'
import type { MedicalService } from '@/services/vet/services.utils'

import { redirect } from 'next/navigation'
import { Calendar } from 'lucide-react'

import ScheduleEditor from './ScheduleEditor'
import SmartBackButton from '@/components/shared/SmartBackButton'

export default async function SchedulePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles')
    .select('id, role').eq('user_id', user.id).single()
  if (!profile) redirect('/auth/login')

  const { data: schedules } = await admin.from('clinic_schedules')
    .select('*').eq('vet_profile_id', profile.id).order('day_of_week').order('start_time')

  const services = await getActiveCachedVetServices(profile.id, async () => {
    const { data } = await admin.from('medical_services')
      .select('id, name, duration_minutes, is_home_service, is_active')
      .eq('vet_id', profile.id)
      .eq('is_active', true)
      .order('name')
    return (data as MedicalService[]) ?? []
  })


  return (
    <div className="min-h-screen bg-[var(--vp-bg)] py-6 sm:py-10 px-4 sm:px-6 sm:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Breadcrumb & Intelligent Navigation */}
        <div className="flex items-center gap-2">
          <SmartBackButton fallbackHref="/vet/appointments" label="Volver" />
          <span className="text-xs text-[var(--vp-muted)]">/</span>
          <span className="text-xs font-semibold text-[var(--vp-ink)]">Configurar Horario</span>
        </div>

        {/* Page Header */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[var(--vp-border)] shadow-sm space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--vp-brand-soft)] text-[var(--vp-brand-dark)] text-xs font-bold uppercase tracking-wider">
            <Calendar size={13} />
            <span>Disponibilidad Médica</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--vp-ink)] tracking-tight font-[family-name:var(--vp-font-display)]">
            Horario de atención
          </h1>
          <p className="text-xs sm:text-sm text-[var(--vp-muted)] max-w-2xl leading-relaxed">
            Define las jornadas de disponibilidad en que atiendes a tus pacientes y organiza qué servicios médicos atiendes en cada bloque horario.
          </p>
        </div>

        {/* Schedule Editor Component */}
        <ScheduleEditor
          schedules={schedules ?? []}
          services={services ?? []}
          vetProfileId={profile.id}
        />
      </div>
    </div>
  )
}
