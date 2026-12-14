import { useState, useEffect, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { createClient, getCleanChannel } from '@/lib/supabase/client'
import { useNotifications } from '@/hooks/useNotifications'
import { useCallSession } from '@/hooks/useCallSession'
import { useAccessRequests } from '@/hooks/useAccessRequests'
import { getCurrentProfileIdAction } from '@/app/actions/auth'
import { getLocalDateString } from '@/lib/utils/time'

export function isNotificationRingingStale(createdAt?: string, maxAgeMs = 3 * 60 * 1000): boolean {
  if (!createdAt) return false
  const time = new Date(createdAt).getTime()
  if (isNaN(time)) return false
  return Date.now() - time > maxAgeMs
}

export const CALL_TRIGGER_NOTIFICATION_TYPES = [
  'video_call_ringing',
  'immediate_accepted',
  'video_call_accepted',
] as const

export function isCallTriggerNotification(type?: string | null): boolean {
  if (!type) return false
  return (CALL_TRIGGER_NOTIFICATION_TYPES as readonly string[]).includes(type)
}

export function calculatePiPPosition(
  windowWidth: number,
  windowHeight: number,
  x: number,
  y: number,
  pipSize = { width: 380, height: 235 },
  margin = 8
) {
  return {
    x: Math.max(margin, Math.min(windowWidth - pipSize.width - margin, x)),
    y: Math.max(margin, Math.min(windowHeight - pipSize.height - margin, y)),
  }
}

export function useOwnerIncomingCall() {
  const router = useRouter()
  const [profileId, setProfileId] = useState<string | null>(null)
  const { requests: pendingRequests } = useAccessRequests(profileId)
  const pendingRequestsCount = pendingRequests.length
  const { unreadCount: notificationsCount } = useNotifications(profileId)

  const [incomingCallAppt, setIncomingCallAppt] = useState<any | null>(null)
  const [openRoom, setOpenRoom] = useState(false)
  const [showRating, setShowRating] = useState(false)
  const [callTokenData, setCallTokenData] = useState<any | null>(null)
  const [callTokenLoading, setCallTokenLoading] = useState(false)
  const [callTokenError, setCallTokenError] = useState<string | null>(null)

  // PiP states for the owner (default to floating PiP to avoid full-screen takeover)
  const [isPiP, setIsPiP] = useState(true)
  const [pipPos, setPipPos] = useState<{ x: number; y: number } | null>(null)
  const isDragging = useRef(false)
  const dragStart = useRef({ x: 0, y: 0 })
  const initialPos = useRef({ x: 0, y: 0 })

  // Reset position when PiP toggles
  useEffect(() => {
    if (isPiP && !pipPos && typeof window !== 'undefined') {
      setPipPos({ x: window.innerWidth - 380 - 24, y: window.innerHeight - 235 - 24 })
    }
    if (!isPiP) setPipPos(null)
  }, [isPiP, pipPos])

  // Keep within bounds on resize
  useEffect(() => {
    if (!isPiP) return
    const onResize = () => setPipPos(prev => {
      if (!prev) return null
      return calculatePiPPosition(window.innerWidth, window.innerHeight, prev.x, prev.y)
    })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [isPiP])

  const handleDragStart = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!isPiP) return
    const target = e.target as HTMLElement
    if (target.closest('button') || target.closest('a')) return
    e.preventDefault()

    const cx = 'touches' in e ? e.touches[0].clientX : e.clientX
    const cy = 'touches' in e ? e.touches[0].clientY : e.clientY
    isDragging.current = true
    dragStart.current = { x: cx, y: cy }
    initialPos.current = { x: pipPos?.x ?? (window.innerWidth - 380 - 24), y: pipPos?.y ?? (window.innerHeight - 235 - 24) }

    const move = (ev: MouseEvent | TouchEvent) => {
      if (!isDragging.current) return
      const mx = 'touches' in ev ? ev.touches[0].clientX : ev.clientX
      const my = 'touches' in ev ? ev.touches[0].clientY : ev.clientY
      setPipPos(
        calculatePiPPosition(
          window.innerWidth,
          window.innerHeight,
          initialPos.current.x + mx - dragStart.current.x,
          initialPos.current.y + my - dragStart.current.y
        )
      )
    }
    const up = () => {
      isDragging.current = false
      document.removeEventListener('mousemove', move)
      document.removeEventListener('mouseup', up)
      document.removeEventListener('touchmove', move)
      document.removeEventListener('touchend', up)
    }
    document.addEventListener('mousemove', move)
    document.addEventListener('mouseup', up)
    document.addEventListener('touchmove', move)
    document.addEventListener('touchend', up)
  }, [isPiP, pipPos])

  const {
    sessionStatus,
    vetInRoom,
    end,
    reject,
    trackPresence,
    untrackPresence,
  } = useCallSession(incomingCallAppt?.id || '__disabled__')

  // Obtener perfil de tutor
  useEffect(() => {
    getCurrentProfileIdAction().then((id) => {
      if (id) setProfileId(id)
    })
  }, [])

  // Handle call ending or rejection
  useEffect(() => {
    if (incomingCallAppt && (sessionStatus === 'ended' || sessionStatus === 'rejected')) {
      setIncomingCallAppt(null)
      setOpenRoom(false)
    }
  }, [sessionStatus, incomingCallAppt])

  // Realtime checking for active/ringing calls
  useEffect(() => {
    if (!profileId) return
    const supabase = createClient()

    const checkActiveCalls = async () => {
      try {
        const res = await fetch('/api/appointments/active-call')
        if (res.ok) {
          const data = await res.json()
          if (data?.activeCall) {
            setIncomingCallAppt({
              id: data.activeCall.id,
              appointment_date: data.activeCall.appointment_date,
              appointment_time: data.activeCall.appointment_time,
              reason: data.activeCall.reason,
              appointment_type: data.activeCall.appointment_type,
              pets: { name: data.activeCall.pet_name },
              vet_profile: {
                full_name: data.activeCall.vet_name,
                avatar_url: data.activeCall.vet_avatar,
              },
            })
          }
        }
      } catch (e) {
        console.error('Error checking active calls:', e)
      }
    }

    checkActiveCalls()

    const handleRingingNotif = (notif: { type: string; metadata?: any; created_at?: string }) => {
      if (!notif || !isCallTriggerNotification(notif.type)) return
      if (isNotificationRingingStale(notif.created_at)) return

      const meta = notif.metadata
      const apptId = meta?.appointment_id
      if (apptId) {
        const todayStr = getLocalDateString(new Date(), 'Europe/Madrid')
        const cleanMetaDate = meta?.appointment_date ? String(meta.appointment_date).split('T')[0] : null
        if (!cleanMetaDate || cleanMetaDate >= todayStr) {
          setIncomingCallAppt((prev: any) => {
            if (prev && prev.id === apptId) return prev
            return {
              id: apptId,
              appointment_date: cleanMetaDate || todayStr,
              appointment_time: (meta?.appointment_time || '').slice(0, 5),
              reason: meta?.reason || '',
              pets: { name: meta?.pet_name || 'Mascota' },
              vet_profile: {
                full_name: meta.vet_name || 'Veterinario',
                avatar_url: meta.vet_avatar || null,
              },
            }
          })

          fetch(`/api/owner/appointments/${apptId}`)
            .then(res => res.ok ? res.json() : null)
            .then(fullAppt => {
              if (fullAppt && fullAppt.id) {
                setIncomingCallAppt((prev: any) => prev && prev.id === apptId ? { ...prev, ...fullAppt } : prev)
              }
            })
            .catch(e => console.error('Error fetching appointment details for ringing call:', e))
        }
      }
    }

    const instanceId = Math.random().toString(36).substring(2, 8)
    const channel = getCleanChannel(supabase, `realtime_nav_notifications:${profileId}:${instanceId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `recipient_id=eq.${profileId}`
      }, (payload) => {
        const notif = payload.new as { type: string; metadata: any; created_at?: string }
        if (notif && isCallTriggerNotification(notif.type)) {
          handleRingingNotif(notif)
        } else if (notif && notif.type === 'appointment_confirmed') {
          window.dispatchEvent(new CustomEvent('pf:new_notification', {
            detail: {
              type: 'appointment_confirmed',
              title: notif.metadata?.title || 'Cita Confirmada',
              body: notif.metadata?.body || 'Tu cita ha sido confirmada por el veterinario.',
              metadata: notif.metadata
            }
          }))
          router.refresh()
        } else if (notif && (notif.type === 'video_call_ended' || notif.type === 'video_call_rejected')) {
          const apptId = notif.metadata?.appointment_id
          setIncomingCallAppt((prev: any) => {
            if (prev && prev.id === apptId) {
              setOpenRoom(false)
              return null
            }
            return prev
          })
        }
      })
      .subscribe()

    const handleGlobalNotif = (e: Event) => {
      const customEv = e as CustomEvent
      const notif = customEv.detail
      if (notif && isCallTriggerNotification(notif.type)) {
        handleRingingNotif(notif)
      }
    }
    window.addEventListener('pf:new_notification', handleGlobalNotif)

    return () => {
      supabase.removeChannel(channel)
      window.removeEventListener('pf:new_notification', handleGlobalNotif)
    }
  }, [profileId, router])


  // Listener para evento openAppointmentModal
  useEffect(() => {
    const handleOpen = (e: Event) => {
      const customEvent = e as CustomEvent
      const detail = customEvent.detail
      let query = ''
      if (detail) {
        const params = new URLSearchParams()
        if (detail.selectedVet?.id) params.set('vet', detail.selectedVet.id)
        if (detail.selectedPetId) params.set('pet', detail.selectedPetId)
        if (detail.step) params.set('step', String(detail.step))
        if (detail.appointmentType) params.set('type', detail.appointmentType)
        query = '?' + params.toString()
      }
      router.push(`/owner/appointments/book${query}`)
    }
    window.addEventListener('openAppointmentModal', handleOpen)
    return () => window.removeEventListener('openAppointmentModal', handleOpen)
  }, [router])

  const handleRejectIncomingCall = async () => {
    if (incomingCallAppt) {
      try {
        await reject('Llamada rechazada por el tutor')
      } catch (e) {
        console.warn('[useOwnerIncomingCall] Error o sesión ya cerrada al rechazar:', e)
      } finally {
        setIncomingCallAppt(null)
      }
    }
  }

  const handleAcceptIncomingCall = async (tier?: 'low' | 'fast') => {
    if (!incomingCallAppt) return
    setCallTokenLoading(true)
    setCallTokenError(null)
    try {
      const tierQuery = tier ? `&tier=${tier}` : ''
      const res = await fetch(`/api/video/token?appointmentId=${incomingCallAppt.id}${tierQuery}`)
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.error || `Error ${res.status} al obtener token`)
      }
      const data = await res.json()
      setCallTokenData(data)
    } catch (err) {
      console.error('[useOwnerIncomingCall] Error fetching video token:', err)
      setCallTokenError(err instanceof Error ? err.message : 'Error al conectar con la sala')
    } finally {
      setCallTokenLoading(false)
    }
    trackPresence('owner')
    setOpenRoom(true)
    setIsPiP(false)
  }

  const handleSwitchTier = async (targetTier: 'low' | 'fast') => {
    if (!incomingCallAppt) return
    setCallTokenLoading(true)
    setCallTokenError(null)
    try {
      console.log(`[useOwnerIncomingCall] 🚀 Switching tier to ${targetTier}...`)
      const res = await fetch(`/api/video/token?appointmentId=${incomingCallAppt.id}&tier=${targetTier}`)
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.error || `Error ${res.status} al cambiar de servidor`)
      }
      const data = await res.json()
      setCallTokenData(data)
    } catch (err) {
      console.error('[useOwnerIncomingCall] Error switching tier:', err)
      setCallTokenError(err instanceof Error ? err.message : 'Error al cambiar de servidor')
    } finally {
      setCallTokenLoading(false)
    }
  }

  const handleCloseRoom = async () => {
    if (incomingCallAppt) {
      await end('owner')
      untrackPresence()
    }
    setOpenRoom(false)
    setIsPiP(false)
    setPipPos(null)
    setCallTokenData(null)
    setCallTokenError(null)
    setShowRating(true)
  }

  const handleRatingDone = () => {
    setShowRating(false)
    setIncomingCallAppt(null)
  }

  return {
    profileId,
    pendingRequestsCount,
    notificationsCount,
    incomingCallAppt,
    setIncomingCallAppt,
    openRoom,
    showRating,
    callTokenData,
    callTokenLoading,
    callTokenError,
    jitsiTokenData: callTokenData,
    jitsiTokenLoading: callTokenLoading,
    jitsiTokenError: callTokenError,
    isPiP,
    setIsPiP,
    pipPos,
    handleDragStart,
    sessionStatus,
    vetInRoom,
    handleRejectIncomingCall,
    handleAcceptIncomingCall,
    handleSwitchTier,
    handleCloseRoom,
    handleRatingDone,
  }
}
