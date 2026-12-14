import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Clock, AlertTriangle, CheckCircle, Building2, ChevronRight, CalendarX, User, Stethoscope } from 'lucide-react'
import PageHeader from '@/components/shared/PageHeader'
import BackLink from '@/components/shared/BackLink'
import { fetchPendingAppointments } from '@/lib/appointments/pending-queries'
import PendingRejectButton from '@/components/vet/PendingRejectButton'
import PetAvatar from '@/components/shared/PetAvatar'
import { timeToMinutes, getLocalDateString, getLocalTimeString } from '@/lib/utils/time'

export const dynamic = 'force-dynamic'

const DAY_NAMES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

type Schedule = {
  day_of_week: number
  start_time:  string
  end_time:    string
  is_active:   boolean
}

function scheduleStatus(
  date: string,
  time: string,
  schedules: Schedule[]
): 'in' | 'out' | 'no-schedule' {
  if (!date || !time) return 'no-schedule'
  const cleanDate = date.split('T')[0]
  const dayOfWeek = new Date(cleanDate + 'T12:00:00').getDay()
  const active    = schedules.filter(s => s.is_active && s.day_of_week === dayOfWeek)
  if (active.length === 0) return 'no-schedule'
  const tMinutes = timeToMinutes(time)
  return active.some(s => {
    const startM = timeToMinutes(s.start_time)
    const endM = timeToMinutes(s.end_time)
    return tMinutes >= startM && tMinutes < endM
  }) ? 'in' : 'out'
}

export default async function PendingAppointmentsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()

  const { data: profile } = await admin.from('profiles')
    .select('id, user_id, role').eq('user_id', user.id).single()
  if (!profile || !['veterinarian'].includes(profile.role)) {
    redirect('/vet/dashboard')
  }

  const [appts, { data: schedulesRaw }] = await Promise.all([
    fetchPendingAppointments(admin, profile.id, profile.user_id),
    admin.from('clinic_schedules')
      .select('day_of_week, start_time, end_time, is_active')
      .or(`vet_profile_id.eq.${profile.id}${profile.user_id && profile.user_id !== profile.id ? `,vet_profile_id.eq.${profile.user_id}` : ''}`)
      .eq('is_active', true),
  ])

  const schedules = (schedulesRaw ?? []) as Schedule[]

  const enriched = appts.map(a => {
    let apptDate = a.appointment_date
    let apptTime = a.appointment_time
    if (a.appointment_type === 'inmediata' && (!apptDate || apptDate <= '2000-01-01')) {
      if (a.created_at) {
        const createdAtDate = new Date(a.created_at)
        apptDate = getLocalDateString(createdAtDate, 'Europe/Madrid')
        if (apptTime === '00:00' || !apptTime) {
          apptTime = getLocalTimeString(createdAtDate, 'Europe/Madrid')
        }
      }
    }
    return {
      ...a,
      appointment_date: apptDate,
      appointment_time: apptTime,
      isAffiliated:   true,
      scheduleStatus: scheduleStatus(apptDate, apptTime, schedules),
    }
  })

  return (
    <>
      <style>{`
        .pending-card {
          display: flex;
          align-items: stretch;
          background: var(--vp-white);
          border: 1px solid var(--vp-border);
          border-radius: 16px;
          transition: border-color .15s, box-shadow .15s;
          overflow: hidden;
        }
        .pending-card:hover {
          border-color: var(--vp-brand);
          box-shadow: 0 4px 18px var(--vp-brand-soft);
        }
        .pending-main-link {
          display: flex;
          flex: 1;
          min-width: 0;
          padding: 12px;
          gap: 10px;
          text-decoration: none;
          align-items: center;
        }
        @media (min-width: 640px) {
          .pending-main-link {
            padding: 16px;
            gap: 16px;
          }
        }
        .pending-avatars {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
        }
        .pending-info {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .pending-top-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .pending-pet-title {
          display: flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
        }
        .pending-time-pill {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          background: var(--vp-bg);
          padding: 3px 8px;
          border-radius: 10px;
          border: 1px solid var(--vp-border);
          flex-shrink: 0;
        }
        .pending-pills-row {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-wrap: wrap;
          margin-top: 2px;
        }
        .pending-status-pill {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 11px;
          font-weight: 600;
          padding: 2px 8px;
          border-radius: 10px;
        }
        .pending-actions {
          display: flex;
          align-items: center;
          padding-right: 8px;
          flex-shrink: 0;
        }
      `}</style>

      <div style={{ marginBottom: 20 }}>
        <BackLink 
          fallbackHref="/vet/dashboard" 
          fallbackLabel="Volver al inicio" 
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', textDecoration: 'none' }} 
        />
      </div>

      <PageHeader
        title="Citas entrantes"
        subtitle={enriched.length === 0 ? 'Sin citas entrantes' : `${enriched.length} solicitud${enriched.length !== 1 ? 'es' : ''} por confirmar`}
      />

      {enriched.length === 0 ? (
        <div style={{ background: 'var(--vp-white)', border: '1px solid var(--vp-border)', borderRadius: 14, padding: '48px 20px', textAlign: 'center' }}>
          <CalendarX size={40} strokeWidth={1.5} style={{ color: 'var(--vp-muted)', marginBottom: 12 }} />
          <p style={{ font: 'var(--vp-text-h3)', color: 'var(--vp-ink)', margin: '0 0 6px' }}>Sin citas entrantes</p>
          <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', margin: 0 }}>Cuando los tutores soliciten citas aparecerán aquí.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {enriched.map(appt => {
            const cleanDate = (appt.appointment_date || '').split('T')[0]
            const dateObj = cleanDate ? new Date(`${cleanDate}T12:00:00`) : null
            const dayLabel = dateObj && !isNaN(dateObj.getTime()) ? DAY_NAMES[dateObj.getDay()] : '—'
            const dateLabel = dateObj && !isNaN(dateObj.getTime())
              ? dateObj.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })
              : '—'
            const timeLabel = (appt.appointment_time || '').slice(0, 5) || 'Por definir'

            return (
              <div key={appt.id} className="pending-card">
                <Link href={`/vet/appointments/${appt.id}?returnTo=/vet/appointments/pending`} className="pending-main-link">
                  {/* Left: Date Bubble & Avatar */}
                  <div className="pending-avatars">
                    <div style={{
                      width: 48, height: 48, borderRadius: 12, background: 'var(--vp-brand-soft)',
                      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                      flexShrink: 0,
                    }}>
                      <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--vp-brand)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{dayLabel}</span>
                      <span style={{ fontSize: 15, fontWeight: 800, color: 'var(--vp-brand)', lineHeight: 1.1 }}>{dateLabel.split(' ')[0]}</span>
                      <span style={{ fontSize: 9, color: 'var(--vp-brand)', letterSpacing: '0.02em' }}>{dateLabel.split(' ')[1]}</span>
                    </div>

                    <PetAvatar species={appt.pets?.species ?? 'Dog'} photoUrl={appt.pets?.photo_url} size={42} />
                  </div>

                  {/* Center: Main Info */}
                  <div className="pending-info">
                    <div className="pending-top-row">
                      <div className="pending-pet-title">
                        <span style={{ font: 'var(--vp-text-body)', fontSize: 15, fontWeight: 700, color: 'var(--vp-ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {appt.pets?.name ?? 'Mascota'}
                        </span>
                        <span style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', textTransform: 'capitalize', flexShrink: 0 }}>
                          · {appt.pets?.species ?? '—'}
                        </span>
                      </div>

                      <div className="pending-time-pill">
                        <Clock size={12} style={{ color: 'var(--vp-brand)' }} />
                        <span style={{ font: 'var(--vp-text-sm)', fontWeight: 600, color: 'var(--vp-ink)' }}>{timeLabel}</span>
                      </div>
                    </div>

                    {appt.profiles && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <User size={13} style={{ color: 'var(--vp-muted)', flexShrink: 0 }} />
                        <span style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          <strong style={{ fontWeight: 600, color: 'var(--vp-ink-light)' }}>Tutor:</strong> {appt.profiles.full_name}
                        </span>
                      </div>
                    )}
                    
                    {(appt.appointment_type || appt.reason) && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <Stethoscope size={13} style={{ color: 'var(--vp-brand)', flexShrink: 0 }} />
                        <span style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                           <strong style={{ fontWeight: 600, color: 'var(--vp-brand)' }}>{appt.appointment_type === 'inmediata' ? 'Urgencia/Inmediata' : 'Consulta'}:</strong> {appt.reason ?? 'Sin detalles'}
                        </span>
                      </div>
                    )}

                    <div className="pending-pills-row">
                      {appt.isAffiliated ? (
                        <span className="pending-status-pill" style={{ background: '#f0fdf4', color: '#16a34a', border: '1px solid #bbf7d0' }}>
                          <CheckCircle size={11} /> Afiliado
                        </span>
                      ) : (
                        <span className="pending-status-pill" style={{ background: '#fffbeb', color: '#b45309', border: '1px solid #fef3c7' }}>
                          <Building2 size={11} /> No afiliado
                        </span>
                      )}

                      {appt.scheduleStatus !== 'in' && (
                        <span className="pending-status-pill" style={{ background: '#fff7ed', color: '#c2410c', border: '1px solid #ffedd5' }}>
                          <AlertTriangle size={11} /> Fuera de horario
                        </span>
                      )}
                    </div>
                  </div>

                  <ChevronRight size={16} style={{ color: 'var(--vp-hint)', flexShrink: 0 }} />
                </Link>

                <div className="pending-actions">
                  <PendingRejectButton appointmentId={appt.id} petName={appt.pets?.name ?? 'la cita'} />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}
