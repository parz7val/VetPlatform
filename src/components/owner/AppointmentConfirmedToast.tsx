'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import Link from 'next/link'
import { CheckCircle, MessageSquare, Video, X, Calendar, Clock } from 'lucide-react'
import type { ConfirmedAppointment } from '@/types/notifications'
import {
  APPOINTMENT_CONFIRMATION_POLL_MS,
  APPOINTMENT_CONFIRMATION_MAX_BACKOFF_MS,
  SEEN_NOTIFICATION_RETENTION,
} from '@/lib/notifications/constants'

const LS_KEY = 'pf_seen_confirmations'

function getSeenIds(): Set<string> {
  try {
    const raw = localStorage.getItem(LS_KEY)
    const arr = raw ? (JSON.parse(raw) as string[]) : []
    return new Set(arr)
  } catch {
    return new Set()
  }
}

/** Batch insert: a single read + a single write to localStorage even when
 *  the poll surfaces N new appointments at once. Replaces the previous
 *  per-id `markAsSeen` which performed 2N JSON parses + N writes per poll. */
function markAllAsSeen(ids: readonly string[]) {
  if (ids.length === 0) return
  try {
    const seen = getSeenIds()
    for (const id of ids) seen.add(id)
    const trimmed = [...seen].slice(-SEEN_NOTIFICATION_RETENTION)
    localStorage.setItem(LS_KEY, JSON.stringify(trimmed))
  } catch { /* non-critical */ }
}

export default function AppointmentConfirmedToast() {
  const [queue, setQueue]   = useState<ConfirmedAppointment[]>([])
  const [current, setCurrent] = useState<ConfirmedAppointment | null>(null)

  /** Single-flight async poller. Accepts an AbortSignal so the in-flight
   *  fetch can be cancelled when the component unmounts. Returns true on
   *  successful HTTP response so the scheduler can reset its backoff. */
  const poll = useCallback(async (signal: AbortSignal): Promise<boolean> => {
    try {
      const res = await fetch('/api/owner/appointments/confirmation', { signal })
      if (signal.aborted)         return false
      if (!res.ok)                return false
      const data = await res.json() as { appointments?: ConfirmedAppointment[] }
      if (signal.aborted)         return false
      const all   = data.appointments ?? []
      const seen  = getSeenIds()
      const fresh = all.filter(a => !seen.has(a.id))
      if (fresh.length > 0) {
        // Mark as seen on fetch — prevents later polls from re-queuing
        // the same item while it's already shown, which would cause the
        // same toast to reappear after dismiss.
        markAllAsSeen(fresh.map(a => a.id))
        setQueue(prev => {
          const existingIds = new Set(prev.map(a => a.id))
          const newOnes = fresh.filter(a => !existingIds.has(a.id))
          return [...prev, ...newOnes]
        })
      }
      return true
    } catch {
      // AbortError lands here on unmount — treat as a non-success without
      // logging; for real network errors the scheduler will back off anyway.
      return false
    }
  }, [])

  // Conexión SSE en tiempo real (Área C: Redis Pub/Sub → SSE)
  // Reemplaza las peticiones de polling continuo si SSE está disponible.
  const sseActiveRef = useRef(false)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') return

    let eventSource: EventSource | null = null
    try {
      eventSource = new EventSource('/api/owner/events')

      eventSource.onopen = () => {
        sseActiveRef.current = true
      }

      eventSource.onmessage = (e) => {
        try {
          if (!e.data || e.data.startsWith(':')) return
          const payload = JSON.parse(e.data)
          if (payload.type === 'appointment_confirmed') {
            const apptId = payload.appointmentId || payload.id
            if (!apptId) return
            const seen = getSeenIds()
            if (!seen.has(apptId)) {
              markAllAsSeen([apptId])
              const freshItem: ConfirmedAppointment = {
                id: apptId,
                petName: payload.petName || 'Tu mascota',
                vetName: payload.vetName || 'Veterinario',
                clinicName: 'VetPlatform',
                appointmentDate: payload.appointmentDate || '',
                appointmentTime: payload.appointmentTime || '',
                isVirtual: Boolean(payload.isVirtual),
                videoCallUrl: `/owner/appointments/${apptId}`,
                conversationId: payload.conversationId ?? null,
              }
              setQueue(prev => {
                if (prev.some(a => a.id === apptId)) return prev
                return [...prev, freshItem]
              })
            }
          }
        } catch {
          // Ignorar payloads malformados
        }
      }

      eventSource.onerror = () => {
        sseActiveRef.current = false
        eventSource?.close()
      }
    } catch {
      sseActiveRef.current = false
    }

    // Listener de evento en memoria (0ms latencia para notificaciones Realtime)
    const handleGlobalNotif = (e: Event) => {
      const customEv = e as CustomEvent
      const notif = customEv.detail
      if (notif && (notif.type === 'appointment_confirmed' || notif.type === 'immediate_accepted')) {
        const meta = notif.metadata
        const apptId = meta?.appointment_id || notif.action_url?.split('/').pop()
        if (!apptId) return
        const seen = getSeenIds()
        if (!seen.has(apptId)) {
          markAllAsSeen([apptId])
          const freshItem: ConfirmedAppointment = {
            id: apptId,
            petName: meta?.pet_name || 'Tu mascota',
            vetName: meta?.vet_name || notif.title || 'Veterinario',
            clinicName: 'VetPlatform',
            appointmentDate: meta?.appointment_date || '',
            appointmentTime: meta?.appointment_time || '',
            isVirtual: meta?.is_virtual ?? true,
            videoCallUrl: `/owner/appointments/${apptId}`,
            conversationId: meta?.conversation_id ?? null,
          }
          setQueue(prev => {
            if (prev.some(a => a.id === apptId)) return prev
            return [...prev, freshItem]
          })
        }
      }
    }
    window.addEventListener('pf:new_notification', handleGlobalNotif)

    return () => {
      sseActiveRef.current = false
      eventSource?.close()
      window.removeEventListener('pf:new_notification', handleGlobalNotif)
    }
  }, [])

  // Scheduler de respaldo (Polling degradado solo si SSE no está activo o se desconecta)
  const timerRef    = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inFlightRef = useRef(false)
  useEffect(() => {
    let cancelled = false
    let backoff   = APPOINTMENT_CONFIRMATION_POLL_MS
    const abort   = new AbortController()

    const schedule = (delay: number) => {
      if (cancelled) return
      timerRef.current = setTimeout(tick, delay)
    }

    const tick = async () => {
      timerRef.current = null
      if (cancelled || inFlightRef.current) return
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return // wake-up handled by visibilitychange
      }
      // Si SSE está activo y funcionando, omitir la petición HTTP de polling para ahorrar DB
      if (sseActiveRef.current) {
        schedule(APPOINTMENT_CONFIRMATION_POLL_MS)
        return
      }

      inFlightRef.current = true
      let ok = false
      try {
        ok = await poll(abort.signal)
      } finally {
        inFlightRef.current = false
      }
      if (cancelled) return                             // unmounted while awaiting
      backoff = ok
        ? APPOINTMENT_CONFIRMATION_POLL_MS
        : Math.min(backoff * 2, APPOINTMENT_CONFIRMATION_MAX_BACKOFF_MS)
      schedule(backoff)
    }

    const onVisible = () => {
      if (
        document.visibilityState === 'visible'
        && !timerRef.current
        && !inFlightRef.current
      ) tick()
    }

    tick()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      abort.abort()
      if (timerRef.current) clearTimeout(timerRef.current)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [poll])


  // Dequeue: show one toast at a time. Functional updater preserves any
  // newly-polled items appended between the read of `queue` and the write,
  // and keeps the effect deterministic under React strict-mode double-runs.
  useEffect(() => {
    if (!current && queue.length > 0) {
      setCurrent(queue[0])
      setQueue(prev => prev.slice(1))
    }
  }, [current, queue])

  function dismiss() {
    // Items are already marked as seen on poll-fetch; nothing to persist here.
    setCurrent(null)
  }

  if (!current) return null

  const dateLabel = (() => {
    try {
      return new Date(current.appointmentDate + 'T12:00:00').toLocaleDateString('es-ES', {
        weekday: 'long', day: 'numeric', month: 'long',
      })
    } catch { return current.appointmentDate }
  })()

  return (
    <>
      <style>{`
        @keyframes vp-toast-in {
          from { opacity: 0; transform: translate(-50%, 24px) scale(0.97); }
          to   { opacity: 1; transform: translate(-50%, 0) scale(1); }
        }
        .vp-appt-toast {
          position: fixed;
          bottom: calc(88px + env(safe-area-inset-bottom, 0px));
          left: 50%;
          transform: translate(-50%, 0);
          width: calc(100% - 32px);
          max-width: 420px;
          background: #fff;
          border-radius: 20px;
          box-shadow: 0 12px 40px rgba(0,0,0,0.2), 0 2px 8px rgba(0,0,0,0.08);
          z-index: 9999;
          animation: vp-toast-in 0.35s cubic-bezier(.22,1,.36,1) both;
          overflow: hidden;
        }
      `}</style>

      <div className="vp-appt-toast" role="alertdialog" aria-label="Cita confirmada">
        {/* Green header strip */}
        <div style={{
          background: 'linear-gradient(135deg,#16a34a,#15803d)',
          padding: '14px 16px 12px',
          display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CheckCircle size={22} strokeWidth={2} style={{ color: '#fff', flexShrink: 0 }} />
            <div>
              <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#fff', lineHeight: 1.2 }}>
                ¡Cita confirmada!
              </p>
              <p style={{ margin: '2px 0 0', fontSize: 12, color: 'rgba(255,255,255,.85)', lineHeight: 1.3 }}>
                {current.vetName} ha aceptado la cita de <strong>{current.petName}</strong>
              </p>
            </div>
          </div>
          <button
            onClick={dismiss}
            aria-label="Cerrar"
            style={{
              background: 'rgba(255,255,255,.2)', border: 'none', cursor: 'pointer',
              borderRadius: 8, padding: '4px 6px', color: '#fff', flexShrink: 0,
              display: 'flex', alignItems: 'center',
            }}
          >
            <X size={15} strokeWidth={2.5} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '14px 16px 16px' }}>
          <div style={{ display: 'flex', gap: 16, marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Calendar size={13} strokeWidth={2} style={{ color: 'var(--vp-muted,#9ca3af)', flexShrink: 0 }} />
              <span style={{ fontSize: 13, color: 'var(--vp-ink,#111)', textTransform: 'capitalize' }}>{dateLabel}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Clock size={13} strokeWidth={2} style={{ color: 'var(--vp-muted,#9ca3af)', flexShrink: 0 }} />
              <span style={{ fontSize: 13, color: 'var(--vp-ink,#111)' }}>{current.appointmentTime}</span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            {current.conversationId && (
              <Link
                href={`/owner/messages/${current.conversationId}`}
                onClick={dismiss}
                style={{
                  flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                  padding: '11px 12px', borderRadius: 12, textDecoration: 'none',
                  background: 'var(--vp-coral,#3ba99c)', color: '#fff',
                  fontSize: 13, fontWeight: 700,
                }}
              >
                <MessageSquare size={15} strokeWidth={2.5} />
                Ir al chat
              </Link>
            )}
            {current.isVirtual && (
              <Link
                href={current.videoCallUrl}
                onClick={dismiss}
                style={{
                  flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                  padding: '11px 12px', borderRadius: 12, textDecoration: 'none',
                  background: '#6366f1', color: '#fff',
                  fontSize: 13, fontWeight: 700,
                }}
              >
                <Video size={15} strokeWidth={2.5} />
                Videollamada
              </Link>
            )}
            {!current.conversationId && !current.isVirtual && (
              <Link
                href="/owner/appointments"
                onClick={dismiss}
                style={{
                  flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                  padding: '11px 12px', borderRadius: 12, textDecoration: 'none',
                  background: 'var(--vp-coral,#3ba99c)', color: '#fff',
                  fontSize: 13, fontWeight: 700,
                }}
              >
                Ver mis citas
              </Link>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
