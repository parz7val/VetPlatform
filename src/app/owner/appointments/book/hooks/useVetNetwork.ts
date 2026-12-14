import { useState, useEffect } from 'react'
import type { VetProfile } from './useVetData'

export function useVetNetwork(step: number) {
  const [vetNetwork, setVetNetwork] = useState<VetProfile[]>([])
  const [loadingNetwork, setLoadingNetwork] = useState(false)
  const [networkError, setNetworkError] = useState<string | null>(null)

  useEffect(() => {
    if ((step === 3 || step === 5) && vetNetwork.length === 0) {
      let active = true
      setLoadingNetwork(true)
      setNetworkError(null)

      fetch('/api/owner/vet-network')
        .then(async r => {
          if (!r.ok) {
            const errJson = await r.json().catch(() => ({}))
            throw new Error(errJson.error || 'Error al cargar la red')
          }
          return r.json()
        })
        .then(data => {
          if (!active) return
          const uniqueVets = new Map<string, VetProfile>()
          for (const n of (data.network ?? [])) {
            if (n.vet_profile_id && n.review_status === 'approved' && !uniqueVets.has(n.vet_profile_id)) {
              uniqueVets.set(n.vet_profile_id, {
                id: n.vet_profile_id,
                full_name: n.vet_name,
                avatar_url: n.vet_avatar_url,
                role: 'veterinarian',
                gender: n.gender,
                review_status: n.review_status,
                has_availability: true
              })
            }
          }
          setVetNetwork(Array.from(uniqueVets.values()))
        })
        .catch(err => {
          if (active) {
            setNetworkError(err.message || 'Error al cargar la red de veterinarios')
          }
        })
        .finally(() => {
          if (active) setLoadingNetwork(false)
        })

      return () => {
        active = false
      }
    }
  }, [step, vetNetwork.length])

  return { vetNetwork, loadingNetwork, networkError }
}
