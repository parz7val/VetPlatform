import { useState, useEffect, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { createClient, getCleanChannel } from '@/lib/supabase/client'
import { setVetAvailabilityAction, getVetAvailabilityAction } from '@/app/actions/vet'
import { getLocalDateString } from '@/lib/utils/time'

export interface IncomingVetCall {
  appointment_id: string
  pet_name: string
  owner_name: string
  reason: string
}

export function isNotificationRingingStale(createdAt: string | number, maxAgeMs = 3 * 60 * 1000): boolean {
  const notifTime = typeof createdAt === 'number' ? createdAt : new Date(createdAt).getTime()
  return Date.now() - notifTime > maxAgeMs
}

export function isCallSessionStale(
  session: { status: string; created_at: string },
  appointmentDate?: string | null,
  now = Date.now()
): boolean {
  const todayStr = getLocalDateString(new Date(now), 'Europe/Madrid')
  const isPastDate = Boolean(appointmentDate && appointmentDate < todayStr)
  const createdAtMs = new Date(session.created_at).getTime()
  const ageMs = now - createdAtMs

  const isRingingStale = session.status === 'ringing' && ageMs > 3 * 60 * 1000
  const isActiveStale = session.status === 'active' && ageMs > 3 * 3600 * 1000

  return isPastDate || isRingingStale || isActiveStale
}

export function useVetIncomingCall(vetId?: string | null) {
  const router = useRouter()
  
  const [available, setAvailable] = useState(false)
  const availableRef = useRef(false)
  const [incoming, setIncoming] = useState<IncomingVetCall | null>(null)
  const [isPostponing, setIsPostponing] = useState(false)

  const notifChannelRef = useRef<any>(null)
  const isMountedRef = useRef(true)

  const goOnline = useCallback(async () => {
    const res = await setVetAvailabilityAction(true)
    if (res.success && isMountedRef.current) {
      setAvailable(true)
      availableRef.current = true
    }
  }, [])

  const goOffline = useCallback(async () => {
    const res = await setVetAvailabilityAction(false)
    if (res.success && isMountedRef.current) {
      setAvailable(false)
      availableRef.current = false
    }
  }, [])

  const toggleAvailability = useCallback(() => {
    if (available) {
      return goOffline()
    } else {
      return goOnline()
    }
  }, [available, goOffline, goOnline])

  const acceptCall = useCallback(async (apptId: string) => {
    try {
      await fetch(`/api/vet/appointments/${apptId}/accept-immediate`, {
        method: 'POST',
      })
    } catch (e) {
      console.error('[useVetIncomingCall] Error on immediate accept:', e)
    }

    router.push(`/vet/consultation/${apptId}`)
    setIncoming(null)
    setIsPostponing(false)
  }, [router])

  const rejectCall = useCallback(async (apptId: string, reason?: string) => {
    try {
      await fetch(`/api/appointments/${apptId}/call`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reject',
          role: 'vet',
          rejection_reason: reason || 'El veterinario no está disponible en este momento.',
        }),
      })
    } catch (e) {
      console.error('[useVetIncomingCall] Error rejecting call:', e)
    }
    setIncoming(null)
    setIsPostponing(false)
  }, [])

  // Track mount status
  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  // Load real availability and check active calls from DB on mount
  useEffect(() => {
    if (!vetId) return

    getVetAvailabilityAction(vetId).then((res) => {
      if (res.success && typeof res.is_available === 'boolean' && isMountedRef.current) {
        setAvailable(res.is_available)
        availableRef.current = res.is_available
      }
    })

    // Check active / ringing calls for re-entry via BFF endpoint
    fetch('/api/appointments/active-call')
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data?.activeCall && isMountedRef.current && availableRef.current) {
          setIncoming({
            appointment_id: data.activeCall.appointment_id,
            pet_name: data.activeCall.pet_name,
            owner_name: data.activeCall.owner_name,
            reason: data.activeCall.reason || 'Consulta virtual en progreso',
          })
        }
      })
      .catch(err => console.error('[useVetIncomingCall] Error checking active calls:', err))
  }, [vetId])

  // Subscribe to real-time ringing call notifications
  useEffect(() => {
    if (!vetId) return
    const supabase = createClient()

    const channel = getCleanChannel(supabase, `realtime_vet_calls:${vetId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${vetId}`,
        },
        async (payload: any) => {
          const notif = payload.new
          if (notif && notif.type === 'video_call_ringing') {
            if (notif.created_at && isNotificationRingingStale(notif.created_at)) return

            const meta = notif.metadata
            const apptId = meta?.appointment_id
            if (apptId) {
              const currentPath = typeof window !== 'undefined' ? window.location.pathname : ''
              if (currentPath.includes(`/vet/appointments/${apptId}`) || currentPath.includes(`/vet/consultation/${apptId}`)) return
              if (!availableRef.current) return

              const apptType = meta?.appointment_type || 'inmediata'

              if (apptType === 'inmediata' && isMountedRef.current && availableRef.current) {
                setIncoming({
                  appointment_id: apptId,
                  pet_name: meta?.pet_name ?? '—',
                  owner_name: meta?.owner_name ?? '—',
                  reason: meta?.reason || notif.title || 'Videollamada de emergencia',
                })
              }
            }
          } else if (notif && (notif.type === 'video_call_ended' || notif.type === 'video_call_rejected')) {
            const apptId = notif.metadata?.appointment_id
            setIncoming((prev) => {
              if (prev && prev.appointment_id === apptId) {
                return null
              }
              return prev
            })
          }
        }
      )
      .subscribe()

    notifChannelRef.current = channel

    return () => {
      if (notifChannelRef.current) {
        supabase.removeChannel(notifChannelRef.current)
        notifChannelRef.current = null
      }
    }
  }, [vetId])

  return {
    available,
    incoming,
    isPostponing,
    setIsPostponing,
    toggleAvailability,
    goOnline,
    goOffline,
    acceptCall,
    rejectCall,
  }
}
