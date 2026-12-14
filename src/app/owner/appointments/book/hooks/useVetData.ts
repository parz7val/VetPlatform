import { useState, useEffect } from 'react'
import type { ClinicSchedule } from '../booking-logic'

export interface VetProfile {
  id: string
  full_name: string
  avatar_url: string | null
  role: string
  has_availability: boolean
  gender?: string | null
  review_status?: string | null
}

export function useVetData(vetId: string | null) {
  const [vetProfile, setVetProfile] = useState<VetProfile | null>(null)
  const [vetSchedules, setVetSchedules] = useState<ClinicSchedule[]>([])
  const [loadingVet, setLoadingVet] = useState(false)
  const [vetError, setVetError] = useState<string | null>(null)

  useEffect(() => {
    if (!vetId) {
      setVetProfile(null)
      setVetSchedules([])
      setVetError(null)
      return
    }

    let active = true
    setLoadingVet(true)
    setVetError(null)

    const fetchVetData = async () => {
      try {
        const response = await fetch(`/api/owner/vet-schedule?vetId=${vetId}`, {
          signal: AbortSignal.timeout(5000)
        })
        if (!response.ok) {
          const errData = await response.json().catch(() => ({}))
          throw new Error(errData.error || 'No se pudo cargar la agenda del veterinario')
        }
        const data = await response.json()
        if (active) {
          if (data.vet) {
            setVetProfile(data.vet)
            setVetSchedules(data.schedules ?? [])
          } else {
            setVetError('No se pudo cargar la agenda del veterinario')
          }
        }
      } catch (error: any) {
        if (active) {
          if (error.name === 'AbortError') {
            setVetError('La solicitud de disponibilidad del veterinario ha expirado.')
          } else {
            setVetError(error.message || 'Error al cargar la disponibilidad del veterinario')
          }
        }
      } finally {
        if (active) {
          setLoadingVet(false)
        }
      }
    }

    fetchVetData()

    return () => {
      active = false
    }
  }, [vetId])

  return { vetProfile, vetSchedules, loadingVet, vetError }
}
