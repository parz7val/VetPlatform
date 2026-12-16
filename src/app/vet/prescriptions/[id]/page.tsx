import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect, notFound } from 'next/navigation'
import BackLink from '@/components/shared/BackLink'
import { getPrescriptionExpiryDate } from '@/lib/prescriptions'
import PrescriptionShareClient from '@/components/vet/prescriptions/PrescriptionShareClient'
import { PrescriptionDocumentCard } from '@/components/vet/prescriptions/PrescriptionDocumentCard'
import {
  PRESCRIPTION_DETAIL_CSS,
  getPrescriptionSpeciesLabel,
  type PrescriptionDetail,
} from '@/components/vet/prescriptions/prescriptionDetailStyles'

export default async function PrescriptionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()

  const { data: profile } = await admin.from('profiles')
    .select('id, role').eq('user_id', user.id).single()

  const isVet = profile?.role === 'veterinarian'

  const { data: prescriptionData } = await admin
    .from('prescriptions')
    .select('*, pets(id, name, species, breed, birth_date, weight, photo_url, owner_id, assigned_vet_id), profiles(full_name, email, phone, gender, signature_url, license_number)')
    .eq('id', id)
    .single()

  if (!prescriptionData) notFound()

  // Anti-BOLA access control check
  const isSuperadmin = profile?.role === 'superadmin'
  const isPrescribingVet = prescriptionData.vet_id === profile?.id
  const petData = prescriptionData.pets as { owner_id?: string; assigned_vet_id?: string } | null
  const isAssignedVet = petData?.assigned_vet_id === profile?.id
  const isPetOwner = petData?.owner_id === profile?.id

  if (!isSuperadmin && !isPrescribingVet && !isAssignedVet && !isPetOwner) {
    notFound()
  }

  const p = prescriptionData as unknown as PrescriptionDetail

  const rawSignaturePath = p.profiles?.signature_url ?? null
  let signatureSignedUrl: string | null = null

  if (rawSignaturePath) {
    const storagePath = rawSignaturePath.startsWith('vet-documents/')
      ? rawSignaturePath.replace(/^vet-documents\//, '')
      : rawSignaturePath

    const { data: signedRes } = await admin.storage
      .from('vet-documents')
      .createSignedUrl(storagePath, 86400)

    if (signedRes?.signedUrl) {
      signatureSignedUrl = signedRes.signedUrl
    }
  }

  const dateFormatted = new Date(p.created_at).toLocaleDateString('es-ES', {
    day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
  })

  const expiryDate = getPrescriptionExpiryDate(p.created_at, p.medications)
  const expiryDateFormatted = expiryDate.toLocaleDateString('es-ES', {
    day: 'numeric', month: 'long', year: 'numeric'
  })
  const isActive = expiryDate > new Date()

  const prescriptionCode = p.id.slice(0, 8).toUpperCase()
  const speciesLabel = p.pets ? getPrescriptionSpeciesLabel(p.pets.species) : 'Mascota'

  return (
    <>
      <style>{PRESCRIPTION_DETAIL_CSS}</style>

      <div className="rx-page">
        <div className="rx-topbar no-print">
          <BackLink
            fallbackHref={isVet ? `/vet/pets/${p.pet_id}` : `/owner/pets/${p.pet_id}`}
            fallbackLabel={`Volver a la ficha de ${p.pets?.name}`}
            className="rx-back-link"
          />

          <PrescriptionShareClient
            prescriptionId={p.id}
            prescriptionCode={prescriptionCode}
            petName={p.pets?.name ?? 'Mascota'}
            vetName={p.profiles?.full_name ?? 'Veterinario'}
            expiryDateFormatted={expiryDateFormatted}
          />
        </div>

        <PrescriptionDocumentCard
          prescription={p}
          prescriptionCode={prescriptionCode}
          speciesLabel={speciesLabel}
          dateFormatted={dateFormatted}
          expiryDateFormatted={expiryDateFormatted}
          isActive={isActive}
          signatureSignedUrl={signatureSignedUrl}
        />
      </div>
    </>
  )
}
