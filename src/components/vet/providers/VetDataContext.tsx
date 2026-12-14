'use client'

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { fetchDeduplicated } from '@/lib/client/dedup-fetch'
import type { PetSummary } from '@/types'

export interface ClinicSchedule {
  id: string
  day_of_week: number
  start_time: string
  end_time: string
  slot_duration: number
  is_active: boolean
}

export interface VetDataContextType {
  pets: PetSummary[]
  schedules: ClinicSchedule[]
  vetProfileId: string
  loading: boolean
  error: string | null
  refreshPets: () => Promise<void>
  refreshSchedules: () => Promise<void>
  refreshAll: () => Promise<void>
}

const VetDataContext = createContext<VetDataContextType | undefined>(undefined)

export function VetDataProvider({ children }: { children: React.ReactNode }) {
  const [pets, setPets] = useState<PetSummary[]>([])
  const [schedules, setSchedules] = useState<ClinicSchedule[]>([])
  const [vetProfileId, setVetProfileId] = useState<string>('')
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  const fetchPets = useCallback(async () => {
    try {
      const json = await fetchDeduplicated<{ pets: PetSummary[]; vet_profile_id?: string }>('/api/vet/pets')
      setPets(json.pets ?? [])
      if (json.vet_profile_id) {
        setVetProfileId(json.vet_profile_id)
      }
    } catch (err: any) {
      console.error('[VetDataProvider] Error fetching pets:', err)
      setError(err.message || 'Error al cargar pacientes')
    }
  }, [])

  const fetchSchedules = useCallback(async () => {
    try {
      const json = await fetchDeduplicated<{ schedules: ClinicSchedule[] }>('/api/vet/schedules')
      setSchedules(json.schedules ?? [])
    } catch (err: any) {
      console.error('[VetDataProvider] Error fetching schedules:', err)
    }
  }, [])

  const refreshAll = useCallback(async () => {
    setLoading(true)
    setError(null)
    await Promise.all([fetchPets(), fetchSchedules()])
    setLoading(false)
  }, [fetchPets, fetchSchedules])

  useEffect(() => {
    refreshAll()
  }, [refreshAll])

  return (
    <VetDataContext.Provider
      value={{
        pets,
        schedules,
        vetProfileId,
        loading,
        error,
        refreshPets: fetchPets,
        refreshSchedules: fetchSchedules,
        refreshAll,
      }}
    >
      {children}
    </VetDataContext.Provider>
  )
}

export function useVetData(): VetDataContextType {
  const context = useContext(VetDataContext)
  if (!context) {
    throw new Error('useVetData debe ser usado dentro de un VetDataProvider')
  }
  return context
}

export function useVetPets() {
  const { pets, loading, error, refreshPets, vetProfileId } = useVetData()
  return { pets, loading, error, refreshPets, vetProfileId }
}

export function useVetSchedules() {
  const { schedules, loading, error, refreshSchedules } = useVetData()
  return { schedules, loading, error, refreshSchedules }
}
