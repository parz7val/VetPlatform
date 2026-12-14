import { createAdminClient } from '@/lib/supabase/admin'
import { getVetSessionData } from '@/lib/server-cache'
import { redirect } from 'next/navigation'
import { Calendar, PawPrint } from 'lucide-react'

import HeaderGreeting from '@/components/vet/dashboard/HeaderGreeting'
import StatCard from '@/components/vet/dashboard/StatCard'
import TasksWidget from '@/components/vet/dashboard/TasksWidget'
import AvailabilityWidget from '@/components/vet/dashboard/AvailabilityWidget'
import UpcomingAppointmentsWidget, { type UpcomingAppointment } from '@/components/vet/dashboard/UpcomingAppointmentsWidget'
import RecentPatientsWidget, { type RecentPatient } from '@/components/vet/dashboard/RecentPatientsWidget'
import { mapSchedulesToDashboardView } from '@/lib/schedule/schedule-mapper'
import { getVetDashboardData } from '@/services/vet/dashboard-queries'
import PatientHealthHub from '@/components/vet/dashboard/PatientHealthHub'
import VerificationBanner from '@/components/vet/shared/VerificationBanner'

import { getLocalDateString, getLocalTimeString, timeToMinutes } from '@/lib/utils/time'
import { formatDate } from '@/lib/utils/date'

export const metadata = {
  title: 'Dashboard',
  description: 'Panel de gestión de tu clínica veterinaria.',
}

export const dynamic = 'force-dynamic'

// ── Helpers ────────────────────────────────────────────────────────────────

function greetingByHour(timeZone: string = 'Europe/Madrid'): string {
  const timeStr = getLocalTimeString(new Date(), timeZone)
  const h = parseInt(timeStr.split(':')[0] || '12', 10)
  if (h < 12) return '¡Buenos días'
  if (h < 20) return '¡Buenas tardes'
  return '¡Buenas noches'
}

function formatTodayLabel(date: Date = new Date(), timeZone: string = 'Europe/Madrid'): string {
  return formatDate(date, { preset: 'full', timeZone })
}

// ── Page ──────────────────────────────────────────────────────────────────

export default async function VetDashboard() {
  const { user, profile } = await getVetSessionData()
  if (!user || !profile) redirect('/auth/login')

  if (profile.role === 'superadmin') redirect('/admin')
  if (!['veterinarian'].includes(profile.role ?? '')) {
    redirect('/owner/dashboard')
  }

  const admin = createAdminClient()
  const displayName = profile.full_name ?? 'Doctor(a)'
  
  const vetTz = (profile as any)?.timezone || 'Europe/Madrid'
  const now = new Date()
  const todayIso = getLocalDateString(now, vetTz)

  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth() + 1
  const monthStr = String(currentMonth).padStart(2, '0')
  const lastDayNum = new Date(currentYear, currentMonth, 0).getDate()

  const startOfMonth = `${currentYear}-${monthStr}-01`
  const endOfMonth = `${currentYear}-${monthStr}-${String(lastDayNum).padStart(2, '0')}`

  // ── Fetch dynamic metrics via decoupled backend service ─────────────────
  const dashboardData = await getVetDashboardData(
    admin,
    profile.id,
    todayIso,
    startOfMonth,
    endOfMonth,
    profile.user_id
  )

  const activePetsCount = dashboardData.activePetsCount
  const pendingCount = dashboardData.pendingCount
  const completedAppointmentsCount = dashboardData.completedAppointmentsCount
  const unreadMessagesCount = dashboardData.unreadMessagesCount
  const urgentAppointmentsCount = dashboardData.urgentAppointmentsCount

  const allUpcomingAppointments = dashboardData.todayAppointmentsRaw as unknown as UpcomingAppointment[]
  const recentPatients = dashboardData.recentPatients as unknown as RecentPatient[]

  // Filter today's appointments in memory to derive next patient & today's count
  const todayAppointments = allUpcomingAppointments.filter(appt => appt.appointment_date === todayIso)
  const todayConfirmedAppts = todayAppointments.filter(
    appt => appt.status === 'confirmed'
  )
  const todayCount = todayConfirmedAppts.length

  const tasks = [
    { id: 'citas', label: 'Aprobar citas entrantes', count: pendingCount, href: '/vet/appointments/pending' },
    { id: 'mensajes', label: 'Mensajes sin leer', count: unreadMessagesCount, href: '/vet/messages' },
  ].filter(t => t.count > 0)

  // Next appointment: first one whose time is >= now in the vet's timezone (immune to lexicographical bugs)
  const nowMinutes = timeToMinutes(getLocalTimeString(now, vetTz))
  const sortedTodayConfirmed = [...todayConfirmedAppts].sort(
    (a, b) => timeToMinutes(a.appointment_time) - timeToMinutes(b.appointment_time)
  )
  const nextAppt = sortedTodayConfirmed.find(a => timeToMinutes(a.appointment_time) >= nowMinutes)

  // Filter upcoming appointments for the feed: only confirmed or pending statuses
  const feedAppointments = allUpcomingAppointments.filter(
    a => a.status === 'confirmed' || a.status === 'pending'
  )

  // Process the weekly availability schedule using our mapping utility
  const weeklySchedule = mapSchedulesToDashboardView(dashboardData.weeklySchedule)

  return (
    <>
      <div className="vd-container">
        {/* Checkpoint de verificación — visible solo si review_status != 'approved' */}
        <VerificationBanner />

        {/* ── 1. Header ───────────────────────────────────────────────── */}
        <section className="vd-section">
          <HeaderGreeting
            displayName={displayName}
            greeting={greetingByHour(vetTz)}
            todayLabel={formatTodayLabel(now, vetTz)}
            todayAppointmentsCount={todayCount}
            nextAppointmentPatient={nextAppt?.pets?.name}
            nextAppointmentTime={(nextAppt?.appointment_time || '').slice(0, 5) || undefined}
          />
        </section>

        {/* ── 2. KPI Grid ─────────────────────────────────────────────── */}
        <section className="vd-section">
          <div className="vd-kpi-grid">
            {/* Agenda de hoy */}
            <StatCard
              href="/vet/appointments"
              Icon={Calendar}
              label="Agenda de hoy"
              primaryValue={todayCount}
              primarySuffix="citas programadas"
              secondaryValue={pendingCount}
              secondarySuffix="solicitudes entrantes"
              delay={0}
            />

            {/* Pacientes */}
            <StatCard
              href="/vet/patients"
              Icon={PawPrint}
              label="Pacientes"
              primaryValue={activePetsCount}
              primarySuffix="pacientes activos"
              secondaryValue={completedAppointmentsCount}
              secondarySuffix="citas completadas"
              badge={{ text: `${urgentAppointmentsCount} inmediatas este mes`, variant: 'success' }}
              delay={80}
            />

            {/* Tareas pendientes */}
            <TasksWidget tasks={tasks} />
          </div>
        </section>

        {/* ── 3. Bottom Asymmetric Block ───────────────────────────────── */}
        <section className="vd-section">
          <div className="vd-bottom-full">
            <AvailabilityWidget schedule={weeklySchedule} />
          </div>
        </section>

        <section className="vd-section">
          <div className="vd-feeds-grid">
            <UpcomingAppointmentsWidget appointments={feedAppointments} />
            <RecentPatientsWidget patients={recentPatients} />
          </div>
        </section>

        {/* ── 5. PatientHealthHub — Plantilla 4 ──────────────────────── */}
        {/* Widget de Informes Clínicos y Recetas Electrónicas.           */}
        {/* Vista global del veterinario (sin filtro por pet_id).         */}
        {/* Datos cargados en paralelo mediante Promise.all en el         */}
        {/* Server Action getPatientHubData() — Waterfall protection.     */}
        <section className="vd-section">
          <PatientHealthHub />
        </section>
      </div>

      <style>{`
        @keyframes vd-section-in {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: none; }
        }

        .vd-container {
          display: flex;
          flex-direction: column;
          gap: 28px;
          padding-bottom: 32px;
        }

        .vd-section {
          animation: vd-section-in 0.5s ease both;
        }
        .vd-section:nth-child(2) { animation-delay: 0.06s; }
        .vd-section:nth-child(3) { animation-delay: 0.12s; }
        .vd-section:nth-child(4) { animation-delay: 0.18s; }

        /* ── KPI 3-col grid ── */
        .vd-kpi-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 18px;
        }
        @media (min-width: 640px) {
          .vd-kpi-grid { grid-template-columns: repeat(2, 1fr); }
        }
        @media (min-width: 1024px) {
          .vd-kpi-grid { grid-template-columns: repeat(3, 1fr); }
        }

        .vd-bottom-full {
          display: flex;
          flex-direction: column;
        }

        /* ── Feeds 2-col grid ── */
        .vd-feeds-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 18px;
        }
        @media (min-width: 1024px) {
          .vd-feeds-grid {
            grid-template-columns: 1fr 1fr;
          }
        }
      `}</style>
    </>
  )
}
