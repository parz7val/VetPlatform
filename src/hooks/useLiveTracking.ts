import { useState, useEffect } from 'react'
import { createClient, getCleanChannel } from '@/lib/supabase/client'

export interface Coords {
  lat: number
  lng: number
}

export type SignalStatus = 'connected' | 'connecting' | 'disconnected'

export function useLiveTracking(appointmentId: string) {
  const [coords, setCoords] = useState<Coords | null>(null)
  const [history, setHistory] = useState<Coords[]>([])
  const [signalStatus, setSignalStatus] = useState<SignalStatus>('connecting')
  const [initialCoords, setInitialCoords] = useState<Coords | null>(null)

  useEffect(() => {
    if (!appointmentId) return

    const supabase = createClient()
    const channel = getCleanChannel(supabase, `tracking:${appointmentId}`)

    channel
      .on('broadcast', { event: 'location-update' }, (payload: any) => {
        const { lat, lng } = payload.payload || {}
        if (typeof lat === 'number' && typeof lng === 'number') {
          setCoords({ lat, lng })
          setSignalStatus('connected')
          setInitialCoords((prev) => prev || { lat, lng })
          setHistory((prev) => {
            // Avoid adding identical adjacent points
            if (prev.length > 0) {
              const last = prev[prev.length - 1]
              if (last.lat === lat && last.lng === lng) {
                return prev
              }
            }
            return [...prev, { lat, lng }]
          })
        }
      })

    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        setSignalStatus('connecting')
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        setSignalStatus('disconnected')
      }
    })

    return () => {
      supabase.removeChannel(channel)
    }
  }, [appointmentId])

  return { coords, history, signalStatus, initialCoords }
}
