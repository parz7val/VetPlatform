import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect, notFound } from 'next/navigation'
import ReportDetailClient from './ReportDetailClient'
import { isVetLinkedToOwner } from '@/lib/informes/vet-owner-link'

export default async function ReportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()

  // Buscar perfil del usuario autenticado
  const { data: profile } = await admin.from('profiles').select('id, role').eq('user_id', user.id).single()
  const isVet = !!profile && ['veterinarian', 'superadmin'].includes(profile.role)

  // 1. Consultar informe médico principal con relaciones seguras
  let { data: recordData } = await admin
    .from('medical_records')
    .select(`
      *,
      pets(id, name, species, breed, gender, birth_date, microchip, photo_url, owner_id, assigned_vet_id, profiles!pets_owner_id_fkey(full_name, phone)),
      vet:profiles!medical_records_vet_id_fkey(full_name, license_number, specialty, signature_url)
    `)
    .eq('id', id)
    .maybeSingle()

  // 2. Fallback desacoplado si la unión PostgREST falla por esquemas complejos
  if (!recordData) {
    const { data: rawRecord } = await admin
      .from('medical_records')
      .select('*')
      .eq('id', id)
      .maybeSingle()

    if (rawRecord) {
      const { data: pet } = rawRecord.pet_id
        ? await admin
            .from('pets')
            .select('id, name, species, breed, gender, birth_date, microchip, photo_url, owner_id, assigned_vet_id, profiles!pets_owner_id_fkey(full_name, phone)')
            .eq('id', rawRecord.pet_id)
            .maybeSingle()
        : { data: null }

      const { data: vet } = rawRecord.vet_id
        ? await admin
            .from('profiles')
            .select('full_name, license_number, specialty, signature_url')
            .eq('id', rawRecord.vet_id)
            .maybeSingle()
        : { data: null }

      recordData = {
        ...rawRecord,
        pets: pet,
        vet: vet,
      }
    }
  }

  if (!recordData) notFound()

  // 3. Consultar addendas de forma desacoplada y no bloqueante
  let addendaList: any[] = []
  try {
    const { data: addenda } = await admin
      .from('record_addenda')
      .select('id, body, created_at, author:profiles!record_addenda_author_id_fkey(full_name, license_number)')
      .eq('record_id', id)
      .order('created_at', { ascending: true })
    if (addenda) addendaList = addenda
  } catch {
    // Si la tabla no existe o la relación no está mapeada, no bloquea el informe
  }

  const r = {
    ...recordData,
    record_addenda: addendaList,
  } as any

  // Calcular edad a partir de birth_date si no viene calculada
  if (r.pets && !r.pets.age && r.pets.birth_date) {
    try {
      const birth = new Date(r.pets.birth_date)
      const now = new Date()
      const months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth())
      r.pets.age = months < 12 ? `${months} meses` : `${Math.floor(months / 12)} años`
    } catch {
      // Ignorar fallback de edad
    }
  }

  // Validación de seguridad para tutores
  if (profile?.role === 'pet_owner') {
    if (r.is_published === false) {
      redirect('/owner/dashboard')
    }
    if (r.pets?.owner_id && r.pets.owner_id !== profile?.id) {
      redirect('/owner/dashboard')
    }
  }

  // Validación de seguridad para veterinarios (Anti-BOLA)
  if (profile?.role === 'veterinarian') {
    const isAuthor = r.vet_id === profile.id
    const isAssigned = r.pets?.assigned_vet_id === profile.id
    if (!isAuthor && !isAssigned && profile.role !== 'superadmin') {
      const { count } = await admin.from('appointments')
        .select('id', { count: 'exact', head: true })
        .eq('pet_id', r.pet_id)
        .eq('vet_id', profile.id)

      if (!count) {
        const ownerId = r.pets?.owner_id
        let isLinked = false
        if (ownerId) {
          const linkResult = await isVetLinkedToOwner(admin, profile.id, ownerId)
          isLinked = linkResult.linked
        }
        if (!isLinked) {
          notFound()
        }
      }
    }
  }

  // Generar Signed URL para la firma del veterinario si existe
  let signatureSignedUrl: string | null = null
  if (r.vet?.signature_url) {
    const rawPath = r.vet.signature_url
    const storagePath = rawPath.startsWith('vet-documents/') ? rawPath.replace(/^vet-documents\//, '') : rawPath
    try {
      const { data: signedRes } = await admin.storage.from('vet-documents').createSignedUrl(storagePath, 86400)
      if (signedRes?.signedUrl) {
        signatureSignedUrl = signedRes.signedUrl
      }
    } catch {
      signatureSignedUrl = null
    }
  }

  return (
    <ReportDetailClient
      report={r}
      isVet={isVet}
      signatureSignedUrl={signatureSignedUrl}
    />
  )
}
