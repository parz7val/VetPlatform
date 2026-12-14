import { useState, useEffect, useRef } from 'react'
import { createClient, getCleanChannel } from '@/lib/supabase/client'
import { Capacitor, registerPlugin } from '@capacitor/core'

const isNative = typeof window !== 'undefined' && Capacitor.isNativePlatform()

let BackgroundGeolocation: any = null
if (isNative) {
  try {
    BackgroundGeolocation = registerPlugin<any>('BackgroundGeolocation')
  } catch (e) {
    console.error('[useVetTracking] Error registering BackgroundGeolocation plugin:', e)
  }
}

export interface UseVetTrackingProps {
  appointmentId?: string | null
  onBroadcastLocation?: (lat: number, lng: number) => Promise<void> | void
}

interface Coords {
  lat: number
  lng: number
}

interface ProfileConfig {
  distanceThresholdDelta: number
  intervalMs: number
}

const PROFILE_CONFIGS: Record<'passive_directory' | 'active_trip', ProfileConfig> = {
  passive_directory: {
    distanceThresholdDelta: 0.0009, // ~100 meters
    intervalMs: 300000,             // 5 minutes
  },
  active_trip: {
    distanceThresholdDelta: 0.000135, // ~15 meters
    intervalMs: 15000,              // 15 seconds
  },
}

export function useVetTracking({
  appointmentId = null,
  onBroadcastLocation,
}: UseVetTrackingProps = {}) {
  const [isActive, setIsActive] = useState<boolean>(false)
  const [isTracking, setIsTracking] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [isDegraded, setIsDegraded] = useState<boolean>(false)

  const lastSentCoordsRef = useRef<Coords | null>(null)
  const lastSentTimeRef = useRef<number>(0)
  const hasCheckedLocalStorage = useRef<boolean>(false)

  const profileType = appointmentId ? 'active_trip' : 'passive_directory'
  const activeConfig = PROFILE_CONFIGS[profileType]

  const onBroadcastLocationRef = useRef(onBroadcastLocation)
  const activeConfigRef = useRef(activeConfig)
  const isActiveRef = useRef(isActive)
  // eslint-disable-next-line
  isActiveRef.current = isActive
  const isDegradedRef = useRef(isDegraded)
  // eslint-disable-next-line
  isDegradedRef.current = isDegraded
  const unmountingRef = useRef(false)

  // Keep refs up-to-date
  useEffect(() => {
    onBroadcastLocationRef.current = onBroadcastLocation
  }, [onBroadcastLocation])

  useEffect(() => {
    activeConfigRef.current = activeConfig
  }, [activeConfig])

  useEffect(() => {
    unmountingRef.current = false
    return () => {
      unmountingRef.current = true
    }
  }, [])

  // Initial load from localStorage
  useEffect(() => {
    if (typeof window !== 'undefined' && !hasCheckedLocalStorage.current) {
      hasCheckedLocalStorage.current = true
      const saved = localStorage.getItem('vet_live_tracking')
      if (saved === 'true') {
        setIsActive(true)
      }
    }
  }, [])

  // Synchronize active state to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined' && hasCheckedLocalStorage.current) {
      localStorage.setItem('vet_live_tracking', String(isActive))
    }
  }, [isActive])

  useEffect(() => {
    if (!isActive) {
      setIsDegraded(false)
      return
    }

    setIsTracking(true)
    setError(null)

    if (
      typeof window === 'undefined' ||
      (typeof navigator === 'undefined' && !isNative)
    ) {
      setError('Geolocalización no soportada en este entorno')
      setIsTracking(false)
      return
    }

    // Initialize Supabase client and channel if in active trip profile
    let realtimeChannel: any = null
    if (profileType === 'active_trip' && appointmentId) {
      const supabase = createClient()
      realtimeChannel = getCleanChannel(supabase, `tracking:${appointmentId}`)
      realtimeChannel.subscribe()
    }

    const sendPing = async (lat: number, lng: number, activeVal: boolean) => {
      try {
        const response = await fetch('/api/vet/live-location', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ lat, lng, is_active: activeVal }),
        })

        if (!response.ok) {
          const data = await response.json().catch(() => ({}))
          const errorMessage = data.error || `Error en servidor (${response.status})`
          console.warn('[useVetTracking] Advertencia en respuesta de API de ubicación:', errorMessage)
          setError(errorMessage)
          return false
        }

        return true
      } catch (err: any) {
        const msg = err?.message || 'Error de red al transmitir ubicación'
        console.error('[useVetTracking] Error al enviar ping:', msg)
        setError(msg)
        return false
      }
    }

    const handleSuccess = async (position: GeolocationPosition) => {
      const { latitude, longitude } = position.coords
      const now = Date.now()
      const currentConfig = activeConfigRef.current
      const isPassive = currentConfig.intervalMs === 300000

      let shouldSend = false
      if (!lastSentCoordsRef.current) {
        shouldSend = true
      } else {
        const timeElapsed = now - lastSentTimeRef.current
        if (timeElapsed >= currentConfig.intervalMs) {
          const delta =
            Math.abs(latitude - lastSentCoordsRef.current.lat) +
            Math.abs(longitude - lastSentCoordsRef.current.lng)

          if (delta >= currentConfig.distanceThresholdDelta) {
            shouldSend = true
          }
        }
      }

      if (shouldSend) {
        lastSentTimeRef.current = now
        lastSentCoordsRef.current = { lat: latitude, lng: longitude }

        if (!isPassive) {
          // Send location update strictly via Supabase Broadcast over the channel in active_trip mode
          if (realtimeChannel) {
            try {
              await realtimeChannel.send({
                type: 'broadcast',
                event: 'location-update',
                payload: { lat: latitude, lng: longitude },
              })
              setError(null)
            } catch (broadcastErr: any) {
              console.error('[useVetTracking] Error in broadcast:', broadcastErr)
              setError(broadcastErr.message || 'Error al transmitir broadcast')
            }
          }
          if (onBroadcastLocationRef.current) {
            try {
              await onBroadcastLocationRef.current(latitude, longitude)
            } catch (err: any) {
              console.error('[useVetTracking] Error in onBroadcastLocation callback:', err)
            }
          }
        } else {
          const success = await sendPing(latitude, longitude, true)
          if (success) {
            setError(null)
          }
        }
      }
    }

    const handleError = (err: GeolocationPositionError) => {
      const code = err?.code
      const message = err?.message || 'Error desconocido al obtener ubicación'

      if (code === 1 || code === err?.PERMISSION_DENIED) {
        console.warn('[useVetTracking] Permiso de geolocalización denegado. Cancelando rastreo.')
        setError('Permiso de geolocalización denegado por el usuario')
        setIsActive(false)
        setIsTracking(false)
        if (typeof window !== 'undefined') {
          localStorage.removeItem('vet_live_tracking')
        }
      } else if (code === 2 || code === err?.POSITION_UNAVAILABLE || code === 3 || code === err?.TIMEOUT) {
        if (!isDegradedRef.current) {
          console.warn('[useVetTracking] GPS no respondió a tiempo. Cambiando a geolocalización por red/baja precisión...')
          setIsDegraded(true)
        } else {
          console.warn('[useVetTracking] Error al obtener ubicación por red:', message)
          setError('Ubicación no disponible por GPS. Usando ubicación aproximada de red.')
        }
      } else {
        console.error('[useVetTracking] Error de geolocalización:', { code, message })
        setError(`Error de geolocalización: ${message}`)
      }
    }

    const useNative = isNative && BackgroundGeolocation
    let watchId: any = null
    let watcherPromise: Promise<string> | null = null

    if (useNative) {
      watcherPromise = BackgroundGeolocation.addWatcher(
        {
          backgroundTitle: 'VetPlatform Rastreo de Servicio',
          backgroundMessage: 'Transmitiendo tu ubicación en tiempo real.',
          requestPermissions: true,
          stale: false,
          distanceFilter: profileType === 'active_trip' ? 15 : 100
        },
        (location: any, err: any) => {
          if (err) {
            console.error('[useVetTracking] Native location watcher error:', err)
            handleError({
              code: 3, // TIMEOUT fallback mapping
              message: err.message || 'Error nativo de ubicación',
              PERMISSION_DENIED: 1,
              POSITION_UNAVAILABLE: 2,
              TIMEOUT: 3
            } as any)
            return
          }
          if (location) {
            handleSuccess({
              coords: {
                latitude: location.latitude,
                longitude: location.longitude,
                accuracy: location.accuracy || 0,
                altitude: location.altitude || 0,
                altitudeAccuracy: location.altitudeAccuracy || 0,
                heading: location.bearing || 0,
                speed: location.speed || 0
              },
              timestamp: location.time || Date.now()
            } as any)
          }
        }
      )
      watcherPromise?.catch((e: any) => {
        console.error('[useVetTracking] Error adding background watcher:', e)
        if (typeof navigator !== 'undefined' && navigator.geolocation) {
          console.warn('[useVetTracking] Falling back to navigator.geolocation')
          watchId = navigator.geolocation.watchPosition(handleSuccess, handleError, {
            enableHighAccuracy: !isDegraded,
            timeout: 15000,
            maximumAge: 0,
          })
        } else {
          handleError({
            code: 2,
            message: e?.message || 'Plugin nativo de geolocalización no disponible',
            PERMISSION_DENIED: 1,
            POSITION_UNAVAILABLE: 2,
            TIMEOUT: 3
          } as any)
        }
      })
    } else {
      if (typeof navigator !== 'undefined' && navigator.geolocation) {
        watchId = navigator.geolocation.watchPosition(handleSuccess, handleError, {
          enableHighAccuracy: !isDegraded,
          timeout: 15000,
          maximumAge: 0,
        })
      } else {
        setError('Geolocalización no disponible')
      }
    }

    // Set up heartbeat timer only for passive directory in browser mode
    let heartbeatIntervalId: any = null
    if (profileType === 'passive_directory' && !useNative) {
      heartbeatIntervalId = setInterval(() => {
        if (
          typeof window === 'undefined' ||
          typeof navigator === 'undefined' ||
          !navigator.geolocation
        ) {
          return
        }

        navigator.geolocation.getCurrentPosition(
          async (position) => {
            const { latitude, longitude } = position.coords
            const now = Date.now()
            lastSentTimeRef.current = now
            lastSentCoordsRef.current = { lat: latitude, lng: longitude }
            await sendPing(latitude, longitude, true)
          },
          (err) => {
            handleError(err)
          },
          {
            enableHighAccuracy: !isDegraded,
            timeout: 10000,
            maximumAge: 60000,
          }
        )
      }, activeConfigRef.current.intervalMs)
    }

    return () => {
      if (useNative && watcherPromise) {
        watcherPromise.then((id: string) => {
          BackgroundGeolocation.removeWatcher({ id }).catch((e: any) => {
            console.error('[useVetTracking] Error removing native background watcher:', e)
          })
        }).catch(() => {})
      } else if (
        typeof window !== 'undefined' &&
        typeof navigator !== 'undefined' &&
        navigator.geolocation &&
        watchId !== null
      ) {
        navigator.geolocation.clearWatch(watchId)
      }

      if (heartbeatIntervalId !== null) {
        clearInterval(heartbeatIntervalId)
      }
      if (realtimeChannel) {
        const supabase = createClient()
        supabase.removeChannel(realtimeChannel)
      }
      setIsTracking(false)

      // Ping final de desactivación si se está apagando el hook o desmontando
      if (!isActiveRef.current || unmountingRef.current) {
        if (lastSentCoordsRef.current) {
          const finalLat = lastSentCoordsRef.current.lat
          const finalLng = lastSentCoordsRef.current.lng

          fetch('/api/vet/live-location', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ lat: finalLat, lng: finalLng, is_active: false }),
            keepalive: true,
          }).catch((err) => {
            console.error('[useVetTracking] Error al enviar ping de desactivación en cleanup:', err)
          })
        }

        lastSentCoordsRef.current = null
      }
    }
  }, [isActive, profileType, appointmentId, isDegraded])

  return {
    isActive,
    isTracking,
    error,
    isDegraded,
    setIsActive,
  }
}
