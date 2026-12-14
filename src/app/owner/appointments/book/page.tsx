import { redirect } from 'next/navigation'
import { createAdminClient } from '@/lib/supabase/admin'
import { getUserAndProfile } from '@/lib/server-cache'
import BookingWizard from './BookingWizard'
import type { PetOption } from '@/types/appointment-flow'

export const metadata = { title: 'Reservar Cita' }
export const dynamic = 'force-dynamic'

export default async function BookAppointmentPage({
  searchParams,
}: {
  searchParams: Promise<{ vet?: string; vet_id?: string; service?: string; service_id?: string; pet?: string; step?: string; type?: string; reschedule?: string; reason?: string }>
}) {
  const { user, profile } = await getUserAndProfile()
  if (!user || !profile) redirect('/auth/login')

  // Validar que el rol corresponda a un propietario tutor
  if (profile.role !== 'pet_owner') {
    redirect('/unauthorized')
  }

  const { vet: vetParamRaw, vet_id: vetIdParam, service: serviceParamRaw, service_id: serviceIdParam, pet: petParam, step: stepParam, type: typeParam, reschedule: rescheduleParam, reason: reasonParam } = await searchParams
  const vetParam = vetParamRaw || vetIdParam
  const serviceParam = serviceParamRaw || serviceIdParam

  const admin = createAdminClient()

  // Obtener las mascotas del propietario que estén activas
  const { data: petsData } = await admin
    .from('pets')
    .select('id, name, species, photo_url, assigned_vet_id')
    .eq('owner_id', profile.id)
    .eq('is_active', true)
    .order('name')

  const ownerPets: PetOption[] = (petsData || []).map((p: any) => ({
    id: p.id,
    name: p.name,
    species: p.species,
    photo_url: p.photo_url,
    clinics: [],
    assigned_vet_id: p.assigned_vet_id,
  }))

  const rawStep = stepParam ? parseInt(stepParam, 10) : 1
  const initialStep = (rawStep >= 1 && rawStep <= 9 ? rawStep : 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <BookingWizard
        ownerPets={ownerPets}
        tutorProfile={{
          full_name: profile.full_name,
          avatar_url: profile.avatar_url,
          is_tester: profile.is_tester ?? false,
        }}
        initialVetId={vetParam || null}
        initialServiceId={serviceParam || null}
        initialPetId={petParam || null}
        initialStep={initialStep}
        initialType={typeParam === 'inmediata' ? 'inmediata' : 'programada'}
        initialReschedule={rescheduleParam || null}
        initialReason={reasonParam || ''}
      />
    </div>
  )
}
