import { useState, useEffect } from 'react'

let cachedProvider: 'webrtc' | 'jitsi' | null = null
let cachedPromise: Promise<{ provider: 'webrtc' | 'jitsi' }> | null = null

export function useVideoProvider() {
  const [provider, setProvider] = useState<'webrtc' | 'jitsi' | null>(cachedProvider)
  const [isLoading, setIsLoading] = useState<boolean>(!cachedProvider)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (cachedProvider) {
      setProvider(cachedProvider)
      setIsLoading(false)
      return
    }

    if (!cachedPromise) {
      cachedPromise = fetch('/api/video/provider')
        .then(async (res) => {
          if (!res.ok) {
            const errBody = await res.json().catch(() => ({}))
            throw new Error(errBody.error || `HTTP ${res.status}`)
          }
          return res.json()
        })
        .then((data) => {
          cachedProvider = data.provider || 'webrtc'
          return { provider: cachedProvider! }
        })
    }

    cachedPromise
      .then((data) => {
        setProvider(data.provider)
        setIsLoading(false)
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Error al obtener proveedor de video')
        setIsLoading(false)
        cachedPromise = null // Reset so it can retry on next mount
      })
  }, [])

  return {
    provider,
    isLoading,
    error,
    // Add a way to clear/reset cache when updating settings in admin dashboard
    mutate: (newProvider: 'webrtc' | 'jitsi') => {
      cachedProvider = newProvider
      cachedPromise = Promise.resolve({ provider: newProvider })
      setProvider(newProvider)
    }
  }
}
