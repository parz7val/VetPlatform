'use client'

import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react'
import { OwnerPetDTO } from '@/services/owner/pets'

export interface OwnerProfileDTO {
  id: string
  full_name: string | null
  email: string | null
  avatar_url: string | null
  is_tester?: boolean
}

export interface OwnerDataContextValue {
  pets: OwnerPetDTO[]
  profile: OwnerProfileDTO | null
  loading: boolean
  error: string | null
  refetchPets: () => Promise<void>
}

const OwnerDataContext = createContext<OwnerDataContextValue | null>(null)

interface OwnerDataProviderProps {
  children: React.ReactNode
  initialPets?: OwnerPetDTO[]
  initialProfile?: OwnerProfileDTO | null
}

export function OwnerDataProvider({ children, initialPets = [], initialProfile = null }: OwnerDataProviderProps) {
  const [pets, setPets] = useState<OwnerPetDTO[]>(initialPets)
  const [profile, setProfile] = useState<OwnerProfileDTO | null>(initialProfile)
  const [loading, setLoading] = useState<boolean>(initialPets.length === 0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setProfile(initialProfile)
  }, [initialProfile])

  useEffect(() => {
    if (initialPets.length > 0) {
      setPets(initialPets)
    }
  }, [initialPets])

  const abortControllerRef = useRef<AbortController | null>(null)

  const fetchPets = useCallback(async () => {
    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller

    setLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/owner/pets', { signal: controller.signal })
      if (!res.ok) throw new Error('Error al cargar mascotas')
      const data = await res.json()
      setPets(data.pets ?? [])
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error('[OwnerDataContext] fetch error:', err)
        setError(err.message ?? 'Error de conexión')
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    if (initialPets.length === 0) {
      fetchPets()
    }
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [fetchPets, initialPets.length])

  return (
    <OwnerDataContext.Provider
      value={{
        pets,
        profile,
        loading,
        error,
        refetchPets: fetchPets,
      }}
    >
      {children}
    </OwnerDataContext.Provider>
  )
}

export function useOwnerData(): OwnerDataContextValue {
  const ctx = useContext(OwnerDataContext)
  if (!ctx) {
    throw new Error('useOwnerData debe ser usado dentro de un OwnerDataProvider')
  }
  return ctx
}

export function useOwnerPets(): { pets: OwnerPetDTO[]; loading: boolean; refetchPets: () => Promise<void> } {
  const { pets, loading, refetchPets } = useOwnerData()
  return { pets, loading, refetchPets }
}

export function useOwnerProfile(): OwnerProfileDTO | null {
  const ctx = useContext(OwnerDataContext)
  return ctx?.profile ?? null
}
