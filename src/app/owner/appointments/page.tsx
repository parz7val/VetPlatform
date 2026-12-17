import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import { getUserAndProfile } from '@/lib/server-cache'
import AppointmentsClientLayout from '@/components/owner/appointments/AppointmentsClientLayout'
import type { OwnerCalendarAppointment } from '@/lib/appointments/owner-calendar'
import { classifyForOwner } from '@/lib/appointments/owner-classify'

export const metadata = { title: 'Mis Citas' }
export const dynamic  = 'force-dynamic'

type AppointmentRow = {
  id:                  string
  appointment_date:    string
  appointment_time:    string
  status:              string
  is_virtual:          boolean | null
  reason:              string | null
  modality:            string | null
  appointment_type:    string | null
  notes:               string | null
  cancellation_reason: string | null
  created_at:          string | null
  pets:                { name: string; species: string; assigned_vet_id: string | null; owner_id?: string | null } | null
  vet_profile?:        { full_name: string; gender?: string | null } | null
  duration?:           number | null
  pet_id:              string | null
}

type ConversationRow = {
  id:       string
  metadata: { appointment_id?: string } | null
}

const getVetPrefix = (gender?: string | null): string => {
  if (gender === 'male') return 'Dr.'
  if (gender === 'female') return 'Dra.'
  return 'Dr/a.'
}

export default async function OwnerAppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>
}) {
  const { user, profile } = await getUserAndProfile()
  if (!user || !profile) redirect('/auth/login')

  const { new: newId } = await searchParams

  const admin = createAdminClient()

  let successMessageVet: { id: string; name: string; gender?: string | null } | null = null
  if (newId && newId !== 'true') {
    const { data: newAppt, error: apptError } = await admin
      .from('appointments')
      .select('vet_id')
      .eq('id', newId)
      .eq('owner_id', profile.id)
      .maybeSingle()

    if (apptError) {
      console.error('[OwnerAppointmentsPage] Error:', apptError.message)
    }

    if (newAppt?.vet_id) {
      const { data: newVet, error: vetError } = await admin
        .from('profiles')
        .select('id, full_name, gender')
        .eq('id', newAppt.vet_id)
        .maybeSingle()

      if (vetError) {
        console.error('[OwnerAppointmentsPage] Error:', vetError.message)
      }

      if (newVet) {
        successMessageVet = {
          id: newVet.id,
          name: newVet.full_name,
          gender: newVet.gender,
        }
      }
    }
  }

  // Fetch every appointment for this owner — the calendar paginates
  // visually by month, no need to range here. 500 is a generous cap.
  // Resolve conversation ids in a single round-trip so the detail
  // panel can flip the "Ir al chat" button without an extra fetch.
  // The accept route writes `metadata.appointment_id`, see
  // src/app/api/vet/appointments/[id]/accept/route.ts.
  const [appointmentsRes, conversationsRes] = await Promise.all([
    admin.from('appointments')
      .select(`
        id, appointment_date, appointment_time, status,
        is_virtual, reason, modality, appointment_type,
        notes, cancellation_reason, created_at, vet_id, duration, pet_id,
        pets(name, species, assigned_vet_id, owner_id)
      `)
      .eq('owner_id', profile.id)
      .order('appointment_date', { ascending: false })
      .order('appointment_time', { ascending: false })
      .limit(500),
    admin.from('conversations')
      .select('id, metadata')
      .eq('owner_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(500)
  ])

  if (appointmentsRes.error) {
    console.error('[OwnerAppointmentsPage] Error:', appointmentsRes.error.message)
  }
  if (conversationsRes.error) {
    console.error('[OwnerAppointmentsPage] Error:', conversationsRes.error.message)
  }

  const rows = appointmentsRes.data
  const convRows = conversationsRes.data

  const conversationByAppt = new Map<string, string>()
  for (const c of (convRows ?? []) as ConversationRow[]) {
    const apptId = c.metadata?.appointment_id
    if (apptId && !conversationByAppt.has(apptId)) {
      conversationByAppt.set(apptId, c.id)
    }
  }

  const vetIdsFromAppts = ((rows ?? []) as any[]).map(r => r.vet_id).filter(Boolean)
  const vetIdsFromPets = ((rows ?? []) as any[])
    .map(r => (r.pets?.owner_id === profile.id ? r.pets?.assigned_vet_id : null))
    .filter(Boolean)
  const vetIds = [...new Set([...vetIdsFromAppts, ...vetIdsFromPets])] as string[]
  
  const vetProfiles = new Map<string, { full_name: string; gender?: string | null }>()
  if (vetIds.length > 0) {
    const { data: vp, error: vpError } = await admin.from('profiles').select('id, full_name, gender').in('id', vetIds)
    if (vpError) {
      console.error('[OwnerAppointmentsPage] Error:', vpError.message)
    }
    for (const p of (vp ?? [])) {
      vetProfiles.set(p.id, p)
    }
  }

  // Single authoritative timestamp for the whole request — avoids
  // any skew between the server count displayed in the header and the
  // client-side split inside AppointmentsClientLayout.
  const now = new Date()

  const appointments: OwnerCalendarAppointment[] = ((rows ?? []) as unknown as AppointmentRow[]).map((r: any) => {
    const ownedPet = r.pets?.owner_id === profile.id ? r.pets : null
    const resolvedVetId = r.vet_id || ownedPet?.assigned_vet_id
    const dynamicStatus = classifyForOwner(r, now)
    return {
      ...r,
      pets: ownedPet ? { name: ownedPet.name, species: ownedPet.species, assigned_vet_id: ownedPet.assigned_vet_id } : null,
      clinics: null,
      conversationId: conversationByAppt.get(r.id) ?? null,
      vet_profile: resolvedVetId && vetProfiles.has(resolvedVetId) ? { full_name: (vetProfiles.get(resolvedVetId) as any).full_name, gender: (vetProfiles.get(resolvedVetId) as any).gender } : null,
      dynamicStatus,
    }
  })

  // Count is derived from the already-classified rows — no second pass.
  const upcomingCount = appointments.filter(a => a.dynamicStatus === 'upcoming').length

  return (
    <div style={{ padding: 'max(20px, env(safe-area-inset-top)) 16px 24px', maxWidth: 1200, margin: '0 auto' }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ font: 'var(--vp-text-display)', margin: 0, color: 'var(--vp-ink)', fontSize: 26 }}>Mis citas</h1>
          <p style={{ font: 'var(--vp-text-body)', color: 'var(--vp-muted)', margin: '4px 0 0' }}>
            {upcomingCount} próximas
          </p>
        </div>
      </header>

      {newId && (
        <div style={{
          background: '#edfaf1', border: '1px solid #86efac', borderRadius: 12,
          padding: '12px 16px', marginBottom: 16, fontSize: 14,
          color: '#15803d', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8,
          flexWrap: 'wrap'
        }}>
          <span>✓ Solicitud enviada.</span>
          {successMessageVet ? (
            <span>
              El veterinario{' '}
              <a
                href={`/directorio/vets/${successMessageVet.id}`}
                style={{ color: '#16a34a', textDecoration: 'underline', fontWeight: 700 }}
              >
                {getVetPrefix(successMessageVet.gender)} {successMessageVet.name}
              </a>{' '}
              confirmará pronto tu cita.
            </span>
          ) : (
            <span>El veterinario confirmará pronto tu cita.</span>
          )}
        </div>
      )}

      <AppointmentsClientLayout appointments={appointments} serverNow={now.toISOString()} />
    </div>
  )
}
