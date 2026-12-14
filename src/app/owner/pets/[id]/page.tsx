import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect, notFound } from 'next/navigation'
import OwnerPetView from '@/components/owner/OwnerPetView'
import { computeVaccineRows, getVaccineAlerts } from '@/lib/vaccines'
import { getCachedPetVaccines } from '@/lib/cache/petVaccinesCache'
import { isVideo } from '@/lib/media/mimeSniffer'
import type { Pet, PetFile, PetFileWithUrl, RecordWithVet, AppointmentSummary } from '@/types'


export default async function OwnerPetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles')
    .select('id, primary_vet_id').eq('user_id', user.id).single()

  if (!profile) redirect('/auth/login')

  // Fetch all resources and access verification in parallel!
  const [petRes, recordsRes, filesRes, apptsRes, ownedPetRes, primaryVetRes] = await Promise.all([
    admin.from('pets')
      .select('id, name, species, breed, birth_date, weight, photo_url, gender, neutered, notes, owner_id, assigned_vet_id, assigned_vet:profiles!pets_assigned_vet_id_fkey(id, user_id, full_name, avatar_url)')
      .eq('id', id)
      .single(),
    admin.from('medical_records')
      .select('id, pet_id, vet_id, visit_date, reason, notes, vaccines, medications, attachments, is_published, created_at, profiles(full_name)')
      .eq('pet_id', id).order('visit_date', { ascending: false }),
    admin.from('pet_files')
      .select('id, pet_id, file_name, file_type, file_size, mime_type, notes, category, created_at, file_path, uploaded_by')
      .eq('pet_id', id).order('created_at', { ascending: false }),
    admin.from('appointments')
      .select('id, appointment_date, appointment_time, reason, status, is_virtual, notes, cancellation_reason, appointment_type, modality, created_at')
      .eq('pet_id', id)
      .order('appointment_date', { ascending: false })
      .limit(40),
    admin.from('pets').select('id').eq('id', id).eq('owner_id', profile.id).maybeSingle(),
    profile.primary_vet_id
      ? admin.from('profiles')
          .select('id, user_id, full_name, avatar_url')
          .eq('id', profile.primary_vet_id)
          .maybeSingle()
      : Promise.resolve({ data: null })
  ])

  const pet = petRes.data
  if (!pet) notFound()

  const ownedPet = ownedPetRes.data
  if (!ownedPet) notFound()

  const records = (recordsRes.data ?? []).filter(r => r.is_published !== false)
  const petFiles = filesRes.data
  const appointments = apptsRes.data

  // Separar fotos y vídeos / docs / observaciones del tutor.
  const realFiles = (petFiles ?? []).filter(f => f.file_type !== 'observation')
  const isMedia = (f: { file_type?: string; file_name?: string; mime_type?: string }) =>
    f.file_type === 'photo' || f.file_type === 'video' || isVideo(f.file_name || '', f.mime_type)

  const photoFiles = realFiles.filter(f => isMedia(f))
  const rawDocFiles = realFiles.filter(f => !isMedia(f))

  const urlMap = new Map<string, string>()
  if (realFiles.length > 0) {
    try {
      const paths = realFiles.map(f => f.file_path || '').filter(Boolean)
      if (paths.length > 0) {
        const { data: signedRes } = await admin.storage.from('pet-documents').createSignedUrls(paths, 3600 * 24)
        if (signedRes) {
          for (const item of signedRes) {
            if (item && item.path && item.signedUrl) {
              urlMap.set(item.path, item.signedUrl)
            }
          }
        }
      }
    } catch (err) {
      console.error('[OwnerPetPage] Error generating signed URLs:', err)
    }
  }

  const photosWithUrls = photoFiles.map(f => ({
    ...f,
    publicUrl: f.file_path ? (urlMap.get(f.file_path) ?? '') : ''
  }))

  const docsWithUrls = rawDocFiles.map(f => ({
    ...f,
    publicUrl: f.file_path ? (urlMap.get(f.file_path) ?? '') : ''
  }))

  // Resolve veterinarian responsible or primary vet
  // eslint-disable-next-line react-hooks/purity
  const nowMs = Date.now()
  const species = pet.species ?? 'other'
  const { rows: vaccineRows, alerts: vaccineAlerts } = await getCachedPetVaccines(
    id,
    species,
    async () => {
      const rows = computeVaccineRows((records ?? []) as unknown as RecordWithVet[], species, nowMs)
      const alerts = getVaccineAlerts(rows)
      return { rows, alerts }
    }
  )

  let assignedVet = null
  const vetData = (pet.assigned_vet as any) || primaryVetRes.data
  if (vetData) {
    assignedVet = {
      id: vetData.id,
      user_id: vetData.user_id,
      full_name: vetData.full_name,
      avatar_url: vetData.avatar_url,
      phone: null,
      email: '',
    }
  }

  return (
    <OwnerPetView
      pet={pet as unknown as Pet}
      records={(records ?? []) as unknown as RecordWithVet[]}
      photos={photosWithUrls as PetFileWithUrl[]}
      docs={docsWithUrls as PetFile[]}
      appointments={(appointments ?? []) as AppointmentSummary[]}
      assignedVet={assignedVet}
      vaccineRows={vaccineRows}
      vaccineAlerts={vaccineAlerts}
    />
  )
}
