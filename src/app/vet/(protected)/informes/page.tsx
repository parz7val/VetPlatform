import React from 'react'
import { fetchVetInformesDashboard } from '@/services/vet/informes.service'
import InformesClient from './InformesClient'

export default async function InformesPage() {
  const result = await fetchVetInformesDashboard()

  const initialData = {
    reports: result.reports ?? [],
    prescriptions: result.prescriptions ?? [],
    metrics: result.metrics ?? null
  }

  return <InformesClient initialData={initialData} />
}
