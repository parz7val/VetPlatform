import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect, notFound } from 'next/navigation'
import { CheckCircle, AlertCircle } from 'lucide-react'
import PetProfileClient from '@/components/vet/pets/PetProfileClient'
import AiFloatingWidget from '@/components/vet/AiFloatingWidget'
import { computeVaccineRows, getVaccineAlerts } from '@/lib/vaccines'
import { isVideo } from '@/lib/media/mimeSniffer'
import type { Appointment, MedicalRecord, PetFile, PetWithOwner, Prescription, RecordWithVet } from '@/types'

export default async function PetDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ created?: string; created_prescription?: string; invited?: string; invite_failed?: string }>
}) {
  const { id } = await params
  const { created, created_prescription, invited, invite_failed } = await searchParams

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()

  const { data: profile } = await admin.from('profiles')
    .select('id').eq('user_id', user.id).single()

  const { data: petData } = await admin.from('pets')
    .select('*, profiles!pets_owner_id_fkey(full_name, email, phone)')
    .eq('id', id)
    .single()

  if (!petData) notFound()

  // The (protected) layout already restricts this route to role === 'veterinarian'. Still verify the vet is assigned to this pet or has an appointment with it.
  const petAssignedVetId = (petData as unknown as { assigned_vet_id?: string | null }).assigned_vet_id ?? null
  if (!profile?.id) redirect('/vet/pets')
  if (petAssignedVetId !== profile.id) {
    const { count: apptCount } = await admin.from('appointments')
      .select('id', { count: 'exact', head: true })
      .eq('pet_id', id)
      .eq('vet_id', profile.id)
    if ((apptCount ?? 0) === 0) notFound()
  }

  const pet = petData as PetWithOwner

  const { data: recordsData } = await admin.from('medical_records')
    .select('*, profiles(full_name)')
    .eq('pet_id', id)
    .order('visit_date', { ascending: false })
  const records = (recordsData ?? []) as (MedicalRecord & { profiles: { full_name: string } | null })[]

  // eslint-disable-next-line react-hooks/purity
  const nowMs = Date.now()
  const vaccineRows = computeVaccineRows(records as unknown as RecordWithVet[], pet.species, nowMs)
  const vaccineAlerts = getVaccineAlerts(vaccineRows)

  const { data: appointmentsData } = await admin.from('appointments')
    .select('id, appointment_date, appointment_time, reason, status, is_virtual, notes, cancellation_reason, appointment_type')
    .eq('pet_id', id)
    .order('appointment_date', { ascending: true })
  
  type AppointmentQueryRow = Pick<Appointment, 'id' | 'appointment_date' | 'appointment_time' | 'reason' | 'status' | 'is_virtual' | 'notes' | 'cancellation_reason' | 'appointment_type'>
  const appointments = ((appointmentsData ?? []) as AppointmentQueryRow[]).filter(a =>
    a.status === 'pending' || a.status === 'confirmed'
  )

  const { data: prescriptionsData } = await admin.from('prescriptions')
    .select('*, profiles!prescriptions_vet_id_fkey(full_name)')
    .eq('pet_id', id)
    .order('created_at', { ascending: false })
  const prescriptions = (prescriptionsData ?? []) as (Prescription & { profiles: { full_name: string } | null })[]

  const { data: petFiles } = await admin.from('pet_files')
    .select('id, pet_id, file_path, file_name, file_type, file_size, mime_type, notes, category, created_at, profiles(full_name)')
    .eq('pet_id', id)
    .or('category.neq.private,category.is.null')
    .order('created_at', { ascending: false })

  const files = (petFiles ?? []) as unknown as (PetFile & { profiles: { full_name: string } | null })[]
  const isMedia = (f: { file_type?: string; file_name?: string; mime_type?: string }) =>
    f.file_type === 'photo' || f.file_type === 'video' || isVideo(f.file_name || '', f.mime_type)

  const rawDocFiles = files.filter(f => !isMedia(f) && f.file_type !== 'observation')
  const photoFiles = files.filter(f => isMedia(f))

  const urlMap = new Map<string, string>()
  if (files.length > 0) {
    try {
      const paths = files.map(f => f.file_path || '').filter(Boolean)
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
      console.error('[PetDetailPage] Error generating signed URLs:', err)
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

  return (
    <>
      {created && (
        <div className="rounded-2xl p-4 mb-6 flex items-center gap-3"
          style={{ background: '#edfaf1', border: '1px solid #b2f0c9' }}>
          <CheckCircle size={20} strokeWidth={2} style={{ color: '#1a7a3c', flexShrink: 0 }} />
          <p className="text-sm font-medium" style={{ color: '#1a7a3c' }}>
            ¡{pet.name} registrado exitosamente!{invited && ' Se envió una invitación al tutor.'}
          </p>
        </div>
      )}

      {invite_failed && (
        <div className="rounded-2xl p-4 mb-6 flex items-center gap-3"
          style={{ background: '#fffbeb', border: '1px solid #fde68a' }}>
          <AlertCircle size={20} strokeWidth={2} style={{ color: '#b45309', flexShrink: 0 }} />
          <p className="text-sm font-medium" style={{ color: '#b45309' }}>
            No se pudo enviar la invitación al tutor. Puedes reenviarla desde este paciente.
          </p>
        </div>
      )}

      {created_prescription && (
        <div className="rounded-2xl p-4 mb-6 flex items-center gap-3"
          style={{ background: '#edfaf1', border: '1px solid #b2f0c9' }}>
          <CheckCircle size={20} strokeWidth={2} style={{ color: '#1a7a3c', flexShrink: 0 }} />
          <p className="text-sm font-medium" style={{ color: '#1a7a3c' }}>
            ¡Receta emitida con éxito!
          </p>
        </div>
      )}

      <PetProfileClient
        petId={id}
        pet={pet}
        records={records}
        appointments={appointments}
        prescriptions={prescriptions}
        initialPhotos={photosWithUrls}
        initialDocs={docsWithUrls}
        initialActiveTab={created_prescription ? 'recetas' : undefined}
        vaccineRows={vaccineRows}
        vaccineAlerts={vaccineAlerts}
        nowMs={nowMs}
      />

      <AiFloatingWidget petId={id} petName={pet.name} endpoint="/api/vet/ai-chat" />
    </>
  )
}
