import { createAdminClient } from '@/lib/supabase/admin'
import { notFound } from 'next/navigation'
import { getPrescriptionExpiryDate } from '@/lib/prescriptions'
import { formatDate } from '@/lib/utils/date'
import { headers } from 'next/headers'
import RxPublicClient from './RxPublicClient'
import type { Medication } from '@/types'
import type { Metadata } from 'next'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Receta Médica Veterinaria',
  description: 'Detalle de prescripción veterinaria oficial emitida en VetPlatform.',
  robots: {
    index: false,
    follow: false,
  },
}

type PublicPrescriptionData = {
  id: string
  pet_id: string
  vet_id: string
  created_at: string
  medications: Medication[]
  diet_instructions: string | null
  general_notes: string | null
  pets: {
    name: string
    species: string
    breed: string | null
    birth_date: string | null
    microchip: string | null
  } | null
  profiles: {
    full_name: string
    license_number: string | null
    id_number: string | null
    gender: string | null
    email: string
    phone: string | null
    signature_url: string | null
  } | null
  scan_count: number
  is_dispensed: boolean
}

function getSpeciesLabel(species: string) {
  switch (species) {
    case 'dog': return 'Perro'
    case 'cat': return 'Gato'
    case 'rabbit': return 'Conejo'
    case 'bird': return 'Ave'
    default: return species.charAt(0).toUpperCase() + species.slice(1)
  }
}

export default async function RxPublicPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const admin = createAdminClient()

  const { data: raw } = await admin
    .from('prescriptions')
    .select('*, pets(name, species, breed, photo_url, birth_date, microchip), profiles(full_name, license_number, id_number, gender, email, phone, signature_url)')
    .eq('id', id)
    .single()

  if (!raw) notFound()

  // Count existing scans and check if already dispensed
  const { data: scans } = await admin
    .from('prescription_scans')
    .select('id, dispensed')
    .eq('prescription_id', id)

  const scan_count = scans?.length ?? 0
  const is_dispensed = scans?.some(s => s.dispensed) ?? false

  const p = raw as unknown as PublicPrescriptionData
  p.scan_count = scan_count
  p.is_dispensed = is_dispensed

  // Resolve signature signed URL if available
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

  // Register this page view as a scan (fire-and-forget, don't block render)
  const reqHeaders = await headers()
  const ip = reqHeaders.get('x-forwarded-for') ?? reqHeaders.get('x-real-ip') ?? null
  const userAgent = reqHeaders.get('user-agent') ?? null

  // Only register scan if not already dispensed (1 use policy)
  if (!is_dispensed) {
    try {
      await admin.from('prescription_scans').insert({
        prescription_id: id,
        ip_address: ip,
        user_agent: userAgent,
        dispensed: false,
      })
    } catch (err) {
      console.error('[RX Page] Error inserting prescription scan:', err)
    }
  }

  const expiryDate = getPrescriptionExpiryDate(p.created_at, p.medications)
  const isActive = expiryDate > new Date() && !is_dispensed
  const isExpired = expiryDate <= new Date()

  const expiryDateFormatted = formatDate(expiryDate, 'long')
  const issuedDateFormatted = formatDate(p.created_at, 'long')

  const prescriptionCode = p.id.slice(0, 8).toUpperCase()
  const speciesLabel = p.pets ? getSpeciesLabel(p.pets.species) : 'Mascota'

  return (
    <RxPublicClient
      prescriptionId={p.id}
      prescriptionCode={prescriptionCode}
      petName={p.pets?.name ?? '—'}
      petSpecies={speciesLabel}
      petBreed={p.pets?.breed ?? null}
      petBirthDate={p.pets?.birth_date ?? null}
      petMicrochip={p.pets?.microchip ?? null}
      medications={p.medications}
      dietInstructions={p.diet_instructions}
      generalNotes={p.general_notes}
      vetName={p.profiles?.full_name ?? 'Veterinario'}
      vetLicense={p.profiles?.license_number ?? null}
      vetIdNumber={p.profiles?.id_number ?? null}
      vetGender={p.profiles?.gender ?? null}
      vetEmail={p.profiles?.email ?? null}
      vetPhone={p.profiles?.phone ?? null}
      vetSignatureUrl={signatureSignedUrl}
      issuedDateFormatted={issuedDateFormatted}
      expiryDateFormatted={expiryDateFormatted}
      isActive={isActive}
      isExpired={isExpired}
      isDispensed={is_dispensed}
    />
  )
}
