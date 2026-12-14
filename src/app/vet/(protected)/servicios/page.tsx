import React from 'react'
import { redirect } from 'next/navigation'
import { fetchVetMedicalServices } from '@/services/vet/services.service'
import ServicesClient from './ServicesClient'

export const metadata = { title: 'Catálogo de Servicios' }
export const dynamic = 'force-dynamic'

export default async function ServicesPage() {
  const result = await fetchVetMedicalServices()

  if (!result.success && result.error === 'No autorizado') {
    redirect('/auth/login')
  }
  if (!result.success && result.error?.includes('Acceso denegado')) {
    redirect('/unauthorized')
  }

  return (
    <ServicesClient initialServices={result.services ?? []} />
  )
}
