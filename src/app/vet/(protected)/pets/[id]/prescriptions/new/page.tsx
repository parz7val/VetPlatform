import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import PrescriptionWizardClient from '@/components/vet/prescriptions/PrescriptionWizardClient'
import { PetSummary, VetProfile } from '@/components/vet/prescriptions/types'
import { getVetScopedPets } from '@/services/vet/pets'
import { isVetLinkedToOwner } from '@/lib/informes/vet-owner-link'

export default async function NewPrescriptionPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id: petId } = await params

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()

  // 1. Fetch authenticated veterinarian profile from Supabase
  const { data: profile } = await admin
    .from('profiles')
    .select('id, full_name, phone, license_number, signature_url, avatar_url')
    .eq('user_id', user.id)
    .single()

  let signatureSignedUrl: string | null = profile?.signature_url || null
  if (profile?.signature_url) {
    const rawPath = profile.signature_url
    if (!rawPath.startsWith('http://') && !rawPath.startsWith('https://') && !rawPath.startsWith('data:')) {
      const storagePath = rawPath.startsWith('vet-documents/') ? rawPath.replace(/^vet-documents\//, '') : rawPath
      try {
        const { data: signedRes } = await admin.storage.from('vet-documents').createSignedUrl(storagePath, 86400)
        if (signedRes?.signedUrl) {
          signatureSignedUrl = signedRes.signedUrl
        }
      } catch {
        // Fallback to rawPath if signing fails
      }
    }
  }

  const vetProfile: VetProfile = profile
    ? {
        full_name: profile.full_name || 'Veterinario',
        license_number: profile.license_number ?? null,
        phone: profile.phone ?? null,
        signature_url: signatureSignedUrl,
        avatar_url: profile.avatar_url ?? null,
      }
    : {
        full_name: 'Veterinario',
        license_number: null,
        phone: null,
        signature_url: null,
        avatar_url: null,
      }

  // 2. Fetch veterinarian-scoped pets (Anti-BOLA)
  const scopedResult = await getVetScopedPets(admin, profile ? profile.id : '')
  let petsList: PetSummary[] = (scopedResult.pets || []).map((p) => ({
    id: p.id,
    name: p.name,
    species: p.species,
    breed: p.breed ?? null,
    birth_date: p.birth_date ?? null,
    weight: p.weight ? Number(p.weight) : null,
    sex: p.sex ?? null,
    microchip: p.microchip ?? null,
    photo_url: p.photo_url ?? null,
    owner_id: p.owner_id,
    owner: p.owner,
  }))

  // 3. Fetch target pet if petId is a real UUID and check authorization
  let targetPet: PetSummary | null = petsList.find((p) => p.id === petId) || null
  if (!targetPet && petId && petId !== 'new' && petId !== 'select') {
    const { data: singlePet } = await admin
      .from('pets')
      .select('id, name, species, breed, birth_date, weight, gender, microchip, photo_url, owner_id, assigned_vet_id')
      .eq('id', petId)
      .maybeSingle()

    if (singlePet && profile) {
      const isAssigned = singlePet.assigned_vet_id === profile.id
      let isLinked = false
      if (singlePet.owner_id) {
        const linkRes = await isVetLinkedToOwner(admin, profile.id, singlePet.owner_id)
        isLinked = linkRes.linked
      }

      if (isAssigned || isLinked) {
        let ownerData = null
        if (singlePet.owner_id) {
          const { data: prof } = await admin
            .from('profiles')
            .select('id, full_name, email, phone, avatar_url')
            .eq('id', singlePet.owner_id)
            .maybeSingle()
          if (prof) ownerData = prof
        }

        targetPet = {
          id: singlePet.id,
          name: singlePet.name,
          species: singlePet.species,
          breed: singlePet.breed ?? null,
          birth_date: singlePet.birth_date ?? null,
          weight: singlePet.weight ? Number(singlePet.weight) : null,
          sex: singlePet.gender ?? null,
          microchip: singlePet.microchip ?? null,
          photo_url: singlePet.photo_url ?? null,
          owner_id: singlePet.owner_id,
          owner: ownerData,
        }
        petsList = [targetPet, ...petsList]
      }
    }
  }

  const defaultPet: PetSummary = {
    id: petId,
    name: 'Mascota',
    species: 'Canino',
    breed: null,
    birth_date: null,
    weight: null,
    sex: null,
    microchip: null,
    photo_url: null,
    owner_id: null,
    owner: {
      id: null,
      full_name: 'Tutor sin asignar',
      email: null,
      phone: null,
      avatar_url: null,
    },
  }

  const petNotFound = !targetPet && petId !== 'new' && petId !== 'select'
  const selectedPet: PetSummary = targetPet || petsList[0] || defaultPet

  return (
    <PrescriptionWizardClient
      initialPet={selectedPet}
      initialVet={vetProfile}
      petsList={petsList}
      requestedPetId={petId}
      petNotFoundWarning={petNotFound}
    />
  )
}
