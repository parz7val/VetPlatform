import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import { getUserAndProfile } from '@/lib/server-cache'
import DashboardWidgets from '@/components/owner/dashboard/DashboardWidgets'
import type { DashboardPet } from '@/components/owner/dashboard/PetSummaryWidget'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Mi Perfil' }

export default async function OwnerDashboardPage() {
  const { user, profile } = await getUserAndProfile()
  if (!user || !profile) redirect('/auth/login')

  const admin = createAdminClient()

  // Fetch pets (for the owner)
  const { data: rawPets } = await admin
    .from('pets')
    .select('id, name, species, breed, birth_date, weight, photo_url, gender, neutered, assigned_vet:profiles!pets_assigned_vet_id_fkey(id, full_name, avatar_url, is_available)')
    .eq('owner_id', profile.id)
    .eq('is_active', true)
    .order('created_at', { ascending: true })

  const pets: DashboardPet[] = (rawPets ?? []).map(p => {
    const vet = Array.isArray(p.assigned_vet) ? p.assigned_vet[0] : p.assigned_vet
    return {
      id: p.id,
      name: p.name,
      species: p.species,
      breed: p.breed,
      birth_date: p.birth_date,
      weight: p.weight,
      photo_url: p.photo_url,
      gender: p.gender,
      neutered: p.neutered,
      clinics: null,
      assigned_vet: vet ? {
        id: vet.id,
        full_name: vet.full_name,
        avatar_url: vet.avatar_url,
        is_available: vet.is_available ?? null,
      } : null,
    }
  })

  let upcomingAppointments: any[] = []
  if (pets.length > 0) {
    const now = new Date()
    const year = now.toLocaleString("en-US", { timeZone: "Europe/Madrid", year: "numeric" })
    const month = now.toLocaleString("en-US", { timeZone: "Europe/Madrid", month: "2-digit" })
    const day = now.toLocaleString("en-US", { timeZone: "Europe/Madrid", day: "2-digit" })
    const todayStr = `${year}-${month}-${day}`

    const { data: appts } = await admin
      .from('appointments')
      .select(`
        id, appointment_date, appointment_time, reason, status, modality, vet_id,
        pets(name, assigned_vet_id, assigned_vet:profiles!pets_assigned_vet_id_fkey(avatar_url)),
        vet:profiles!appointments_vet_id_fkey(avatar_url),
        appointment_services(medical_services(name))
      `)
      .in('pet_id', pets.map(p => p.id))
      .in('status', ['pending', 'confirmed'])
      .gte('appointment_date', todayStr)
      .order('appointment_date', { ascending: true })
      .limit(3)

    upcomingAppointments = appts ?? []
  }

  return (
    <div className="vp-dash">
      <div className="vp-dash-inner">
        <DashboardWidgets
          pets={pets}
          upcomingAppointments={upcomingAppointments}
          profile={profile}
        />
      </div>

      <style>{`
        .vp-dash {
          min-height: 100svh;
          background: var(--vp-bg);
        }
        .vp-dash-inner {
          max-width: 1100px;
          margin: 0 auto;
          padding: max(20px, env(safe-area-inset-top)) 16px 32px;
          display: flex; flex-direction: column; gap: 18px;
        }
        @media (min-width: 768px) {
          .vp-dash-inner { padding: 32px 28px 48px; gap: 24px; }
        }
      `}</style>
    </div>
  )
}
