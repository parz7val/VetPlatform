'use client'

import { useState, useCallback, useEffect } from 'react'
import type { Prescription } from '@/types'

export function useConsultationPrescriptions(appointmentId: string, petId: string) {
  const [isPrescriptionModalOpen, setIsPrescriptionModalOpen] = useState(false)
  const [selectedPrescription, setSelectedPrescription] = useState<Prescription | null>(null)
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([])
  const [prescriptionError, setPrescriptionError] = useState<string | null>(null)

  const loadPrescriptions = useCallback(async () => {
    setPrescriptionError(null)
    try {
      const res = await fetch(`/api/vet/prescriptions?appointment_id=${appointmentId}&pet_id=${petId}`)
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.error || `Error ${res.status} al cargar recetas`)
      }
      const data = await res.json()
      setPrescriptions(data.prescriptions || [])
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al cargar recetas'
      setPrescriptionError(msg)
      console.error('[ConsultationWorkspace] Error fetching prescriptions:', err)
    }
  }, [appointmentId, petId])

  useEffect(() => {
    loadPrescriptions()
  }, [loadPrescriptions])

  return {
    isPrescriptionModalOpen,
    setIsPrescriptionModalOpen,
    selectedPrescription,
    setSelectedPrescription,
    prescriptions,
    prescriptionError,
    loadPrescriptions,
  }
}
