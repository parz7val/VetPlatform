import { useState, useEffect, useRef, useCallback } from 'react'
import { createClient, getCleanChannel } from '@/lib/supabase/client'
import type { RealtimeChannel } from '@supabase/supabase-js'

export type CallStatus = 'idle' | 'ringing' | 'active' | 'ended' | 'rejected'

export interface CallSessionState {
  /** Estado de la señalización de la llamada */
  sessionStatus: CallStatus
  /** ID de la sesión activa de call_sessions */
  sessionId: string | null
  /** ISO string del momento en que inició la llamada */
  startedAt: string | null
  /** Duración asignada del servicio en minutos */
  serviceDurationMinutes: number
  /** Segundos restantes de la consulta (0 cuando expira) */
  remainingSeconds: number
  /** Indica si el tiempo del servicio ya expiró */
  timeExpired: boolean
  /** Indica si el tutor (owner) está en la sala de videollamada (Presence) */
  ownerInRoom: boolean
  /** Indica si el veterinario está en la sala de videollamada (Presence) */
  vetInRoom: boolean
  /** Estado de conexión en tiempo real de los canales */
  realtimeStatus: string
  /** Iniciar el timbre como tutor o vet */
  ring: (role: 'vet' | 'owner') => Promise<void>
  /** Aceptar la llamada entrante (solo vet) */
  accept: () => Promise<void>
  /** Rechazar la llamada entrante (solo vet) */
  reject: (reason?: string) => Promise<void>
  /** Colgar la llamada */
  end: (role: 'vet' | 'owner') => Promise<void>
  /** Trackear presencia propia en la sala de videollamada */
  trackPresence: (role: 'vet' | 'owner') => void
  /** Quitar presencia al salir de la sala de videollamada */
  untrackPresence: () => void
}

/**
 * Helper para realizar peticiones HTTP con reintentos exponenciales
 */
export async function fetchWithBackoff(
  url: string,
  options: RequestInit,
  retries = [500, 1500, 4500]
): Promise<Response> {
  let attempt = 0
  while (true) {
    try {
      const res = await fetch(url, options)
      // Si la respuesta es exitosa o es un error de cliente (4xx excepto 429), NO reintentar
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429)) {
        return res
      }
      if (attempt >= retries.length) return res
    } catch (err) {
      if (attempt >= retries.length) throw err
    }
    const delay = retries[attempt]
    await new Promise(resolve => setTimeout(resolve, delay))
    attempt++
  }
}

/**
 * Hook de señalización bidireccional para videollamadas.
 *
 * Combina dos canales de Supabase:
 *  1. Realtime DB (call_sessions) — estado persistente de la máquina de estados
 *  2. Presence Channel — quién está físicamente en la sala en tiempo real
 */
export function useCallSession(appointmentId: string): CallSessionState {
  const [sessionStatus, setSessionStatus] = useState<CallStatus>('idle')
  const [sessionId, setSessionId]         = useState<string | null>(null)
  const [startedAt, setStartedAt]         = useState<string | null>(null)
  const [serviceDurationMinutes, setServiceDurationMinutes] = useState<number>(30)
  const [remainingSeconds, setRemainingSeconds]             = useState<number>(1800)
  const [timeExpired, setTimeExpired]                       = useState<boolean>(false)
  const [ownerInRoom, setOwnerInRoom]     = useState(false)
  const [vetInRoom, setVetInRoom]         = useState(false)
  const [realtimeStatus, setRealtimeStatus] = useState<string>('SUBSCRIBING')

  const dbChannelRef       = useRef<RealtimeChannel | null>(null)
  const presenceChannelRef = useRef<RealtimeChannel | null>(null)

  // ── Helpers para mapear texto de DB al tipo discriminado ──────────────────
  const mapDbStatus = (s: string): CallStatus => {
    if (s === 'ringing')  return 'ringing'
    if (s === 'active')   return 'active'
    if (s === 'ended')    return 'ended'
    if (s === 'rejected') return 'rejected'
    return 'idle'
  }

  // ── Cargar información inicial a través del BFF ───────────────────────────
  const fetchBffState = useCallback(async () => {
    if (!appointmentId || appointmentId === '__disabled__') return
    try {
      const res = await fetch(`/api/appointments/${appointmentId}/call`)
      if (res.ok) {
        const data = await res.json()
        if (data.sessionId) setSessionId(data.sessionId)
        if (data.sessionStatus) setSessionStatus(mapDbStatus(data.sessionStatus))
        if (data.startedAt) setStartedAt(data.startedAt)
        if (data.serviceDurationMinutes) setServiceDurationMinutes(data.serviceDurationMinutes)
      }
    } catch (e) {
      console.error('[useCallSession] fetchBffState error:', e)
    }
  }, [appointmentId])

  useEffect(() => {
    fetchBffState()
  }, [fetchBffState])

  // ── Temporizador del servicio en tiempo real ─────────────────────────────
  useEffect(() => {
    if (sessionStatus !== 'active' || !startedAt) {
      setRemainingSeconds(serviceDurationMinutes * 60)
      setTimeExpired(false)
      return
    }

    const updateTimer = () => {
      const startMs = new Date(startedAt).getTime()
      const elapsedSec = Math.max(0, Math.floor((Date.now() - startMs) / 1000))
      const totalSec = serviceDurationMinutes * 60
      const remain = Math.max(0, totalSec - elapsedSec)
      setRemainingSeconds(remain)
      if (remain <= 0) {
        setTimeExpired(true)
      } else {
        setTimeExpired(false)
      }
    }

    updateTimer()
    const timer = setInterval(updateTimer, 1000)
    return () => clearInterval(timer)
  }, [sessionStatus, startedAt, serviceDurationMinutes])

  // ── Canal 1: Realtime sobre call_sessions (señalización de estado) ────────
  useEffect(() => {
    if (!appointmentId || appointmentId === '__disabled__') {
      setSessionStatus('idle')
      setSessionId(null)
      return
    }

    const supabase = createClient()

    // Suscripción Realtime a cambios en call_sessions
    const channel = getCleanChannel(supabase, `call-session-db:${appointmentId}`)
      .on(
        'postgres_changes',
        {
          event:  '*',
          schema: 'public',
          table:  'call_sessions',
          filter: `appointment_id=eq.${appointmentId}`,
        },
        (payload) => {
          const record = (payload.new ?? payload.old) as {
            id: string
            status: string
            started_at?: string
          } | null

          if (!record) return

          const newStatus = mapDbStatus(record.status)
          setSessionId(record.id)
          setSessionStatus(newStatus)
          if (record.started_at) setStartedAt(record.started_at)
        }
      )
      .subscribe((status) => {
        if (['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(status)) {
          setRealtimeStatus(status)
        } else if (status === 'SUBSCRIBED') {
          setRealtimeStatus('SUBSCRIBED')
        }
      })

    dbChannelRef.current = channel

    return () => {
      supabase.removeChannel(channel)
      dbChannelRef.current = null
    }
  }, [appointmentId])

  const presenceSubscribedRef = useRef(false)
  const pendingTrackRef       = useRef<{ role: 'vet' | 'owner'; joinedAt: number } | null>(null)

  // ── Canal 2: Presence — quién está en la sala en tiempo real ────────
  useEffect(() => {
    if (!appointmentId || appointmentId === '__disabled__') {
      setOwnerInRoom(false)
      setVetInRoom(false)
      presenceSubscribedRef.current = false
      pendingTrackRef.current = null
      return
    }

    const supabase = createClient()

    const channel = getCleanChannel(supabase, `video-presence:${appointmentId}`)
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<{ role: string }>()
        let foundOwner = false
        let foundVet   = false

        Object.values(state).forEach((presences) => {
          presences.forEach((p) => {
            if (p.role === 'owner') foundOwner = true
            if (p.role === 'vet')   foundVet   = true
          })
        })

        setOwnerInRoom(foundOwner)
        setVetInRoom(foundVet)
      })
      .subscribe((status) => {
        if (['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(status)) {
          setRealtimeStatus(status)
          presenceSubscribedRef.current = false
        } else if (status === 'SUBSCRIBED') {
          setRealtimeStatus('SUBSCRIBED')
          presenceSubscribedRef.current = true
          if (pendingTrackRef.current) {
            channel.track(pendingTrackRef.current)
            pendingTrackRef.current = null
          }
        }
      })

    presenceChannelRef.current = channel

    return () => {
      presenceSubscribedRef.current = false
      pendingTrackRef.current = null
      channel.untrack()
      supabase.removeChannel(channel)
      presenceChannelRef.current = null
    }
  }, [appointmentId])

  // ── Acciones de señalización vía API ─────────────────────────────────────
  const callApi = useCallback(async (
    action: 'ring' | 'accept' | 'reject' | 'end',
    role: 'vet' | 'owner',
    extra?: Record<string, unknown>
  ) => {
    if (!appointmentId || appointmentId === '__disabled__') return
    try {
      const res = await fetchWithBackoff(`/api/appointments/${appointmentId}/call`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ action, role, ...extra }),
      })
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}))
        throw new Error(errBody.error || `Error ${res.status}`)
      }
    } catch (e: unknown) {
      console.error(`[useCallSession] ${action} error:`, e)
      throw e
    }
  }, [appointmentId])

  const ring = useCallback(async (role: 'vet' | 'owner') => {
    await callApi('ring', role)
  }, [callApi])

  const accept = useCallback(async () => {
    await callApi('accept', 'vet')
  }, [callApi])

  const reject = useCallback(async (reason?: string, role: 'vet' | 'owner' = 'owner') => {
    await callApi('reject', role, { rejection_reason: reason })
  }, [callApi])

  const end = useCallback(async (role: 'vet' | 'owner') => {
    await callApi('end', role)
  }, [callApi])

  // ── Presence tracking ─────────────────────────────────────────────────────
  const trackPresence = useCallback((role: 'vet' | 'owner') => {
    if (!appointmentId || appointmentId === '__disabled__') return
    const payload = { role, joinedAt: Date.now() }
    if (presenceSubscribedRef.current && presenceChannelRef.current) {
      presenceChannelRef.current.track(payload)
    } else {
      pendingTrackRef.current = payload
    }
    // También informar al backend para telemetría y notificaciones push con reintentos
    fetchWithBackoff(`/api/appointments/${appointmentId}/video-presence`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ role }),
    }).catch((e: unknown) => console.error('[useCallSession] trackPresence error:', e))
  }, [appointmentId])

  const untrackPresence = useCallback(() => {
    pendingTrackRef.current = null
    // No resetear presenceSubscribedRef: el canal sigue suscrito tras untrack().
    // Resetearlo encolaría el próximo trackPresence en pendingTrackRef, que nunca
    // se consumiría (el evento SUBSCRIBED no vuelve a dispararse) → participante invisible.
    presenceChannelRef.current?.untrack()
  }, [])

  return {
    sessionStatus,
    sessionId,
    startedAt,
    serviceDurationMinutes,
    remainingSeconds,
    timeExpired,
    ownerInRoom,
    vetInRoom,
    realtimeStatus,
    ring,
    accept,
    reject,
    end,
    trackPresence,
    untrackPresence,
  }
}
