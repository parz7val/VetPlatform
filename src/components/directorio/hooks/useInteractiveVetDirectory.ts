'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import type {
  Veterinarian,
  ServiceWithLocation,
  ExternalPlace,
  BookingWizardParams,
} from '../types'
import { MADRID_SOL, EMPTY_SERVICES, getDistanceMeters } from '../types'

interface UseInteractiveVetDirectoryProps {
  vets: Veterinarian[]
  services?: ServiceWithLocation[]
  primaryVetId: string | null
  tutorLocation: any
  isSelectionMode?: boolean
  bookingParams?: BookingWizardParams
}

export function useInteractiveVetDirectory({
  vets,
  services = EMPTY_SERVICES,
  primaryVetId,
  tutorLocation,
  isSelectionMode = false,
  bookingParams,
}: UseInteractiveVetDirectoryProps) {
  const router = useRouter()
  const [sortBy, setSortBy] = useState<'rating' | 'distance'>('distance')
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null)
  const [leafletReady, setLeafletReady] = useState(false)
  const [processedVets, setProcessedVets] = useState<Veterinarian[]>([])
  const [processedServices, setProcessedServices] = useState<ServiceWithLocation[]>([])
  const [loadingLocation, setLoadingLocation] = useState(true)
  const [isDegraded, setIsDegraded] = useState(false)
  const [geoError, setGeoError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  const [localRadius, setLocalRadius] = useState<number>(50)
  const [appliedRadius, setAppliedRadius] = useState<number>(50)
  const [externalPlaces, setExternalPlaces] = useState<ExternalPlace[]>([])
  const [isFetchingVets, setIsFetchingVets] = useState<boolean>(false)
  const [hasFetched, setHasFetched] = useState<boolean>(false)
  const [currentWizardVetId, setCurrentWizardVetId] = useState<string | null>(null)

  // 1. Read booking wizard state from session storage
  useEffect(() => {
    if (isSelectionMode) {
      try {
        const saved = sessionStorage.getItem('bookingWizardState')
        if (saved) {
          const parsed = JSON.parse(saved)
          if (parsed.vetId) setCurrentWizardVetId(parsed.vetId)
        }
      } catch {}
    }
  }, [isSelectionMode])

  // 2. Geolocate user on mount
  const handleGeolocate = useCallback(() => {
    const fallbackCoords = () => {
      if (tutorLocation?.coordinates) {
        return { lat: tutorLocation.coordinates[1], lng: tutorLocation.coordinates[0] }
      }
      return MADRID_SOL
    }

    const tryIPLocation = async (messagePrefix: string) => {
      try {
        const res = await fetch('https://ipapi.co/json/')
        if (!res.ok) throw new Error('IP geolocation failed')
        const data = await res.json()
        if (typeof data.latitude === 'number' && typeof data.longitude === 'number') {
          setUserLocation({ lat: data.latitude, lng: data.longitude })
          setGeoError(
            `${messagePrefix} Estimando ubicación aproximada a través de tu red de internet (${data.city || 'IP'}).`
          )
          setLoadingLocation(false)
          setIsDegraded(false)
          return true
        }
      } catch (err) {
        console.warn('[Geolocation] Network IP location fallback failed:', err)
      }
      return false
    }

    const handleFallback = async (message: string) => {
      const success = await tryIPLocation(message)
      if (!success) {
        setGeoError(`${message} Se muestran resultados predeterminados.`)
        setUserLocation(fallbackCoords())
        setLoadingLocation(false)
        setIsDegraded(true)
      }
    }

    setLoadingLocation(true)
    setGeoError(null)

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      handleFallback('Tu navegador no soporta geolocalización.')
      return
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setLoadingLocation(false)
        setIsDegraded(false)
      },
      () => {
        handleFallback('No pudimos acceder a la ubicación del navegador.')
      },
      { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
    )
  }, [tutorLocation])

  useEffect(() => {
    handleGeolocate()
  }, [handleGeolocate])

  // 3. Dynamically load Leaflet once
  useEffect(() => {
    let isMounted = true
    const onReady = () => {
      if (isMounted) setLeafletReady(true)
    }

    if (typeof window !== 'undefined' && (window as any).L) {
      onReady()
      return
    }

    let jsLoaded = false
    let cssLoaded = false
    const check = () => {
      if (jsLoaded && cssLoaded) onReady()
    }

    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link')
      link.id = 'leaflet-css'
      link.rel = 'stylesheet'
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
      link.onload = () => {
        cssLoaded = true
        check()
      }
      document.head.appendChild(link)
    } else {
      cssLoaded = true
    }

    const existingScript = document.getElementById('leaflet-js') as HTMLScriptElement | null
    if (existingScript) {
      if (typeof window !== 'undefined' && (window as any).L) {
        jsLoaded = true
        check()
      } else {
        const handleScriptLoad = () => {
          jsLoaded = true
          check()
        }
        existingScript.addEventListener('load', handleScriptLoad)
        return () => {
          isMounted = false
          existingScript.removeEventListener('load', handleScriptLoad)
        }
      }
    } else {
      const script = document.createElement('script')
      script.id = 'leaflet-js'
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
      script.async = true
      script.onload = () => {
        jsLoaded = true
        check()
      }
      document.head.appendChild(script)
    }

    return () => {
      isMounted = false
    }
  }, [])

  // 4. Process initial data from props
  useEffect(() => {
    if (hasFetched) return

    const processed = vets
      .map((vet) => {
        let lat: number | undefined
        let lng: number | undefined

        if (vet.location?.coordinates) {
          lng = vet.location.coordinates[0]
          lat = vet.location.coordinates[1]
        } else if (typeof vet.location?.lat === 'number' && typeof vet.location?.lng === 'number') {
          lat = vet.location.lat
          lng = vet.location.lng
        }

        const distance =
          userLocation && lat !== undefined && lng !== undefined
            ? getDistanceMeters(userLocation.lat, userLocation.lng, lat, lng)
            : undefined

        return { ...vet, lat, lng, distance }
      })
      .filter((v) => v.lat !== undefined && v.lng !== undefined)

    const processedSvcs = (services ?? []).map((s) => ({
      ...s,
      distance:
        userLocation && s.location?.lat !== undefined && s.location?.lng !== undefined
          ? getDistanceMeters(userLocation.lat, userLocation.lng, s.location.lat, s.location.lng)
          : undefined,
    }))

    setProcessedVets(processed)
    setProcessedServices(processedSvcs)
  }, [vets, services, userLocation, hasFetched])

  // 5. Fetch dynamic data from API
  useEffect(() => {
    if (sortBy === 'distance' && !userLocation) return

    let active = true
    setIsFetchingVets(true)

    const run = async () => {
      try {
        const queryParams: Record<string, string> = {
          _t: Date.now().toString(),
          sortBy,
        }

        if (sortBy === 'distance' && userLocation) {
          queryParams.lat = userLocation.lat.toString()
          queryParams.lng = userLocation.lng.toString()
          queryParams.radius = appliedRadius.toString()
        }

        const params = new URLSearchParams(queryParams)

        const res = await fetch(`/api/directorio/vets?${params}`, {
          signal: AbortSignal.timeout(6000),
          cache: 'no-store',
        })
        if (!res.ok) throw new Error('Error fetching veterinarians')
        const result = await res.json()

        if (!active) return

        const apiVets: Veterinarian[] = (result.data ?? []).map((vet: any) => {
          const lat = vet.location?.lat
          const lng = vet.location?.lng
          const distance =
            vet.distance ??
            (typeof lat === 'number' && typeof lng === 'number' && userLocation
              ? getDistanceMeters(userLocation.lat, userLocation.lng, lat, lng)
              : undefined)
          return { ...vet, lat, lng, distance }
        })

        const apiServices: ServiceWithLocation[] = (result.services ?? []).map((s: any) => {
          const lat = s.location?.lat
          const lng = s.location?.lng
          const distance =
            s.distance ??
            (typeof lat === 'number' && typeof lng === 'number' && userLocation
              ? getDistanceMeters(userLocation.lat, userLocation.lng, lat, lng)
              : undefined)
          return { ...s, distance }
        })

        setProcessedVets(apiVets)
        setProcessedServices(apiServices)
        setExternalPlaces(result.externalPlaces ?? [])
        setHasFetched(true)
        setIsDegraded(false)
      } catch {
        if (!active) return
        setGeoError('No pudimos conectar con el servidor. Mostrando resultados de respaldo.')
        setHasFetched(true)
        setIsDegraded(true)
      } finally {
        if (active) setIsFetchingVets(false)
      }
    }

    run()
    return () => {
      active = false
    }
  }, [userLocation, appliedRadius, sortBy])

  // 6. Navigation handler on select
  const handleVetSelect = useCallback(
    (vet: Veterinarian) => {
      if (isSelectionMode && bookingParams) {
        if (bookingParams.back_to) {
          const sep = bookingParams.back_to.includes('?') ? '&' : '?'
          router.push(`${bookingParams.back_to}${sep}vet_id=${vet.id}`)
        } else {
          const p = new URLSearchParams()
          p.set('vet', vet.id)
          if (bookingParams.pet_id) p.set('pet', bookingParams.pet_id)
          if (bookingParams.returnToStep) p.set('step', bookingParams.returnToStep)
          if (bookingParams.type) p.set('type', bookingParams.type)
          if (bookingParams.reschedule) p.set('reschedule', bookingParams.reschedule)
          if (bookingParams.reason) p.set('reason', bookingParams.reason)
          router.push(`/owner/appointments/book?${p.toString()}`)
        }
      } else {
        router.push(`/directorio/vets/${vet.id}`)
      }
    },
    [router, isSelectionMode, bookingParams]
  )

  // 7. Sort and filter vet list
  const sortedVets = [...processedVets].sort((a, b) =>
    sortBy === 'distance'
      ? (a.distance ?? Infinity) - (b.distance ?? Infinity)
      : b.rating.average - a.rating.average
  )

  const filteredVets = sortedVets.filter((vet) => {
    if (!vet.is_available && vet.id !== primaryVetId) {
      return false
    }

    if (isDegraded && searchQuery) {
      const q = searchQuery.toLowerCase()
      if (!vet.full_name?.toLowerCase().includes(q)) return false
    }
    if (isDegraded && vet.clinic !== null) return false
    return true
  })

  return {
    sortBy,
    setSortBy,
    userLocation,
    leafletReady,
    processedVets,
    processedServices,
    externalPlaces,
    loadingLocation,
    isDegraded,
    geoError,
    searchQuery,
    setSearchQuery,
    localRadius,
    setLocalRadius,
    setAppliedRadius,
    isFetchingVets,
    currentWizardVetId,
    filteredVets,
    handleGeolocate,
    handleVetSelect,
  }
}
