import { useState, useEffect, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { createDeepgramEngine } from '@/lib/stt/deepgram-engine'
import { createWebSpeechEngine } from '@/lib/stt/web-speech-engine'
import { isWebLocksSupported, acquireSttLock, type SttLockHandle } from '@/lib/stt/stt-lock'
import {
  initialBatcherState, addEntry as bufferAddEntry, shouldFlush, flush as bufferFlush,
  toUpsertPayload, requeueFailed, mergeSeededEntries, applyLiveEntry, invertEntries, invertPendingSpeakers,
  initialRetryState, recordFlushFailure, recordFlushSuccess, canAttemptFlush, isTerminalFlushStatus,
  type BatcherState, type RetryState,
} from '@/lib/stt/transcript-buffer'
import type { EngineHandle, SpeechState as EngineSpeechState, TranscriptEntry as EngineTranscriptEntry } from '@/lib/stt/engine-types'

export type SpeechState = EngineSpeechState
export type TranscriptEntry = EngineTranscriptEntry

interface UseSpeechRecognitionOptions {
  appointmentId: string
  role: 'vet' | 'owner'
  enabled?: boolean
  /** Presencial-only: requests Deepgram diarization instead of a fixed role. See deepgram-engine.ts. */
  diarize?: boolean
}

const FLUSH_TICK_MS = 1000

const INVERT_PREPARE_ERROR = 'No se pudo preparar el cambio de etiquetas. Inténtalo de nuevo.'
const INVERT_DEGRADED_WARNING = 'Las etiquetas corregidas no se guardaron en el servidor (migración pendiente).'

export function useSpeechRecognition({ appointmentId, role, enabled = true, diarize = false }: UseSpeechRecognitionOptions) {
  const [state, setState] = useState<SpeechState>('idle')
  const [entries, setEntries] = useState<TranscriptEntry[]>([])
  // Presencial ⇄ correction (F1/F2/F5/F12/B1-B3): see invertSpeakers() below.
  const [inverting, setInverting] = useState(false)
  const [invertError, setInvertError] = useState<string | null>(null)
  const [invertWarning, setInvertWarning] = useState<string | null>(null)
  // F5: whether the CURRENTLY ACTIVE engine is the diarizing Deepgram one —
  // false for the Web Speech fallback, no engine yet, or diarize:false. The
  // ⇄ control only ever makes sense against a diarizing engine.
  const [diarizationActive, setDiarizationActive] = useState(false)

  const roleRef = useRef(role)
  const diarizeRef = useRef(diarize)
  const engineRef = useRef<EngineHandle | null>(null)
  const lockHandleRef = useRef<SttLockHandle | null>(null)
  const bufferRef = useRef<BatcherState>(initialBatcherState())
  // Exponential backoff for the AUTOMATIC flush paths (tick + handleEntry's
  // threshold check) only — a permanently-failing endpoint must not be
  // retried every tick forever. The beacon (last-gasp) and the invert flow's
  // explicit flush (user-initiated, sequenced) both bypass this gate, so
  // they read/write bufferRef directly but never consult retryRef.
  const retryRef = useRef<RetryState>(initialRetryState())
  // Set once a flush comes back with a TERMINAL rejection (403 — see
  // isTerminalFlushStatus in transcript-buffer.ts): the appointment is
  // closed past the server's grace window, so further automatic flush
  // attempts would never succeed. Both automatic flush paths (the tick and
  // handleEntry's threshold check) skip flushing entirely while this is
  // set, instead of burning backoff cycles against a dead endpoint. Reset
  // per appointment in the tick/beacon effect below so switching consults
  // doesn't inherit a stale terminal flag.
  const flushTerminatedRef = useRef(false)
  const supabase = createClient()
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  // F11: the vet's invert preference, persisted across engine recreation
  // (e.g. the wrap-up dictation enable/disable toggle tears down and
  // rebuilds the Deepgram engine) — a ref, not state, since it must be
  // readable synchronously from inside the engine-lifecycle effect without
  // becoming a dependency that re-triggers it.
  const invertedRef = useRef(false)
  // Auto-flush pause flag for the sequenced invert operation below — a ref
  // (not state) so the tick interval and handleEntry, which both close over
  // it via a stable ref, always see the latest value without needing to be
  // re-created.
  const pausedForInvertRef = useRef(false)
  // Tracks the most recently STARTED flushBuffer() call (from any caller —
  // the tick, handleEntry's threshold check, or the invert flow itself) so
  // invertSpeakers() can await whatever flush was already in flight at
  // click time before issuing its own final flush (F1/B1).
  const lastFlushRef = useRef<Promise<boolean>>(Promise.resolve(true))

  useEffect(() => { roleRef.current = role }, [role])
  useEffect(() => { diarizeRef.current = diarize }, [diarize])

  // ── 1. Supabase Realtime broadcast channel (unchanged contract) ──────────
  useEffect(() => {
    if (!appointmentId) return
    const channelName = `transcripts:${appointmentId}`
    const channel = supabase.channel(channelName)
      .on('broadcast', { event: 'speech' }, (payload) => {
        const payloadData = payload.payload as TranscriptEntry
        setEntries((prev) => applyLiveEntry(prev, payloadData))
      })
      // F12: a follower tab (one that did NOT click ⇄) flips every entry it
      // holds once the vet's tab confirms the relabel — keeps every open
      // tab for this appointment consistent without a reload.
      .on('broadcast', { event: 'relabel' }, () => {
        setEntries((prev) => invertEntries(prev))
      })
      .subscribe()

    channelRef.current = channel
    return () => { supabase.removeChannel(channel) }
  }, [appointmentId, supabase])

  const broadcastSpeech = useCallback((entry: TranscriptEntry) => {
    channelRef.current?.send({ type: 'broadcast', event: 'speech', payload: entry })
  }, [])

  // ── 1b. Seed-on-reopen: rehydrate persisted history once per (appointmentId) ──
  // Seeded entries are written directly to state — never through handleEntry —
  // so they are never re-broadcast over Realtime and never re-enter the flush
  // buffer (bufferRef is only ever touched inside handleEntry). Failure here
  // is non-fatal: log and keep today's live-only behavior.
  useEffect(() => {
    if (!enabled || !appointmentId) return
    let cancelled = false
    fetch(`/api/consultations/${appointmentId}/transcript`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`seed fetch failed (${res.status})`))))
      .then((data: { entries?: TranscriptEntry[] }) => {
        if (cancelled) return
        const seeded = Array.isArray(data.entries) ? data.entries : []
        if (seeded.length === 0) return
        setEntries((prev) => mergeSeededEntries(seeded, prev))
      })
      .catch((err) => {
        console.warn('[Speech] failed to seed persisted transcript history, continuing live-only:', err)
      })
    return () => { cancelled = true }
  }, [enabled, appointmentId])

  // ── 2. Durable flush (finals only, batched) ───────────────────────────────
  // Returns whether the flush succeeded — the sequenced invert flow (F1/F2)
  // needs to know this to decide whether it's safe to proceed to the relabel
  // RPC. A `false` return means the batch was re-queued (requeueFailed) for
  // a future retry, exactly as before.
  const flushBufferImpl = useCallback(async (): Promise<boolean> => {
    const { toFlush, next } = bufferFlush(bufferRef.current)
    bufferRef.current = next
    if (toFlush.length === 0) return true
    try {
      const res = await fetch(`/api/consultations/${appointmentId}/transcript`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entries: toUpsertPayload(toFlush, appointmentId) }),
      })
      if (!res.ok) {
        if (isTerminalFlushStatus(res.status)) {
          // Terminal rejection — the appointment closed past its grace
          // window (see the flush route's terminal-status gate). Drop the
          // batch instead of requeueing: retrying a permanent 403 forever
          // would just burn backoff cycles against a decision that will
          // never change for this appointment. Warn once so the loss is
          // visible, then let the automatic paths skip flushing entirely.
          if (!flushTerminatedRef.current) {
            flushTerminatedRef.current = true
            console.warn(`[Speech] transcript flush terminated (${res.status}): appointment is closed; further transcript will remain in-memory only.`)
          }
          return false
        }
        throw new Error(`transcript flush failed (${res.status})`)
      }
      retryRef.current = recordFlushSuccess()
      return true
    } catch (err) {
      console.error('[Speech] transcript flush failed, re-queueing batch:', err)
      const { state: requeuedState, droppedCount } = requeueFailed(bufferRef.current, toFlush, Date.now())
      if (droppedCount > 0) {
        console.warn(`[Speech] transcript buffer exceeded its cap — dropping ${droppedCount} oldest entries`)
      }
      bufferRef.current = requeuedState
      retryRef.current = recordFlushFailure(retryRef.current, Date.now())
      return false
    }
  }, [appointmentId])

  // Every call site goes through this wrapper so `lastFlushRef` always
  // reflects the most recently STARTED flush, regardless of which caller
  // (tick, handleEntry, or invertSpeakers itself) triggered it — required
  // for invertSpeakers() to be able to await "whatever was already in
  // flight at click time" (F1/B1, step 2 of the sequenced operation).
  const flushBuffer = useCallback((): Promise<boolean> => {
    const p = flushBufferImpl()
    lastFlushRef.current = p
    return p
  }, [flushBufferImpl])

  // Beacon-based flush for the tail — used wherever a normal fetch() may be
  // cancelled by unmount/navigation (pagehide, and the final flush on
  // enabled->false / unmount below).
  const flushBufferBeacon = useCallback(() => {
    // Mid-invert, buffered labels are in flux (pre-invert until step 5 flips
    // them): a beacon here can land AFTER the relabel RPC and persist stale
    // labels the RPC will never see again. Skip — the entries stay buffered
    // and flush correctly once the invert completes; only a hard page kill
    // in this sub-second window loses the tail, which beats persisting wrong
    // clinical attribution.
    if (pausedForInvertRef.current) return
    const { toFlush, next } = bufferFlush(bufferRef.current)
    bufferRef.current = next
    if (toFlush.length === 0) return
    const payload = JSON.stringify({ entries: toUpsertPayload(toFlush, appointmentId) })
    const sent = navigator.sendBeacon?.(
      `/api/consultations/${appointmentId}/transcript`,
      new Blob([payload], { type: 'application/json' })
    )
    if (!sent) {
      // sendBeacon unavailable/failed — best-effort keepalive fetch.
      fetch(`/api/consultations/${appointmentId}/transcript`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => { /* best-effort tail flush — nothing else to do here */ })
    }
  }, [appointmentId])

  useEffect(() => {
    if (!enabled || !appointmentId) return
    // Batcher restart per appointment — clear any terminal-rejection flag
    // from a previous appointment so switching consults doesn't inherit a
    // stale "stop flushing" state (see flushTerminatedRef above).
    flushTerminatedRef.current = false
    const tick = setInterval(() => {
      // Paused during the sequenced invert operation (F1/F2/B2/B3) — a
      // pre-invert batch auto-flushing after the relabel RPC already ran
      // (or a post-invert batch auto-flushing WHILE it's in flight) would
      // both persist wrong/double-swapped labels.
      if (
        !pausedForInvertRef.current &&
        !flushTerminatedRef.current &&
        shouldFlush(bufferRef.current, Date.now()) &&
        canAttemptFlush(retryRef.current, Date.now())
      ) flushBuffer()
    }, FLUSH_TICK_MS)

    window.addEventListener('pagehide', flushBufferBeacon)

    return () => {
      clearInterval(tick)
      window.removeEventListener('pagehide', flushBufferBeacon)
      // Final flush of the tail — covers normal consult end (enabled flips
      // false), component unmount, and SPA navigation (no pagehide fires).
      flushBufferBeacon()
    }
  }, [enabled, appointmentId, flushBuffer, flushBufferBeacon])

  // ── 3. Local entry handling: update state + broadcast + queue for flush ──
  const handleEntry = useCallback((entry: TranscriptEntry) => {
    setEntries((prev) => applyLiveEntry(prev, entry))
    broadcastSpeech(entry)
    if (!entry.interim) {
      bufferRef.current = bufferAddEntry(bufferRef.current, entry, Date.now())
      if (
        !pausedForInvertRef.current &&
        !flushTerminatedRef.current &&
        shouldFlush(bufferRef.current, Date.now()) &&
        canAttemptFlush(retryRef.current, Date.now())
      ) flushBuffer()
    }
  }, [broadcastSpeech, flushBuffer])

  const handleStateChange = useCallback((s: SpeechState) => setState(s), [])

  // ── 4. Engine lifecycle: Web Locks election -> Deepgram -> Web Speech fallback ──
  useEffect(() => {
    if (!enabled || !appointmentId) {
      engineRef.current?.stop()
      engineRef.current = null
      lockHandleRef.current?.release()
      lockHandleRef.current = null
      setState('idle')
      setDiarizationActive(false)
      return
    }

    let cancelled = false
    const abortController = new AbortController()
    setDiarizationActive(false)

    async function startFallback(reason: string) {
      if (cancelled) return // don't start a fallback for an unmounted effect
      console.warn(`[Speech] Falling back to Web Speech engine: ${reason}`)
      setDiarizationActive(false) // Web Speech can never diarize — see F5.
      const engine = createWebSpeechEngine(roleRef.current, { onStateChange: handleStateChange, onEntry: handleEntry })
      engineRef.current = engine
      engine.start()
    }

    async function startDeepgram() {
      const engine = createDeepgramEngine(
        { appointmentId, role: roleRef.current, diarize: diarizeRef.current, initialInverted: invertedRef.current },
        { onStateChange: handleStateChange, onEntry: handleEntry, onFatal: (reason) => startFallback(reason) }
      )
      engineRef.current = engine
      try {
        await engine.start()
        if (cancelled) {
          // Effect was cleaned up while start() was in flight — stop
          // immediately instead of leaving the mic/socket running.
          engine.stop()
          return
        }
        // F5: only NOW — a diarizing engine is actually up — is the ⇄
        // control meaningful.
        setDiarizationActive(diarizeRef.current)
      } catch (err) {
        // Always release whatever the failed engine partially acquired
        // (mic/audioCtx/ws) BEFORE constructing any fallback.
        engine.stop()
        if (cancelled) return
        const isPermissionDenied = typeof err === 'object' && err !== null && (err as { name?: string }).name === 'NotAllowedError'
        if (isPermissionDenied) {
          // Engine already surfaced 'denied' — a Web Speech fallback would
          // misreport this as 'unsupported' on browsers without it, hiding
          // the real cause (mic permission) from the user.
          return
        }
        await startFallback(err instanceof Error ? err.message : 'unknown Deepgram start error')
      }
    }

    async function init() {
      if (!isWebLocksSupported()) {
        // Very old browsers: no cross-tab election possible — degrade to "always capture".
        // Emit 'listening' optimistically since there's no queueing to wait on.
        handleStateChange('listening')
        await startDeepgram()
        return
      }
      const handle = await acquireSttLock(appointmentId, roleRef.current, abortController.signal)
      if (cancelled) { handle?.release(); return }
      if (!handle) return // aborted while queued (unmounted before promotion) — stay passive
      lockHandleRef.current = handle
      // Emit 'listening' optimistically only AFTER promotion to leader — the
      // old (pre-Deepgram) hook set 'listening' synchronously on mount, but
      // with cross-tab lock election a queued follower must stay 'idle'
      // instead of falsely reporting 'listening' while capturing nothing.
      // The subsequent token -> WS sequence still takes seconds, during
      // which consumers would otherwise render the raw 'idle' state (e.g.
      // "No soportado" with a dead Reanudar button); if startup then fails,
      // fallback/denied/error states still take over as implemented below.
      handleStateChange('listening')
      await startDeepgram()
    }

    init()

    return () => {
      cancelled = true
      abortController.abort()
      engineRef.current?.stop()
      engineRef.current = null
      lockHandleRef.current?.release()
      lockHandleRef.current = null
      setDiarizationActive(false)
    }
  }, [enabled, appointmentId, handleEntry, handleStateChange])

  const pause = useCallback(() => { engineRef.current?.pause() }, [])
  const resume = useCallback(() => { engineRef.current?.resume() }, [])
  const clear = useCallback(() => setEntries([]), [])

  // Presencial diarization correction (⇄ control) — a SEQUENCED async
  // operation (F1/F2/B1/B2/B3), replacing the old
  // engine-flip -> await-flush -> local-swap -> fire-and-forget-PATCH order,
  // which had three race windows:
  //  (1) a flush batch already in flight at click time could commit AFTER
  //      the relabel RPC, still carrying pre-invert labels;
  //  (2) if the awaited flush failed, the client-side retry
  //      (requeueFailed) would re-flush the pre-invert batch AFTER the RPC
  //      had already run against the DB;
  //  (3) new post-invert finals could auto-flush WHILE the RPC was still in
  //      flight and get swapped twice (once by the vet-driven RPC, once by
  //      their own already-inverted engine label).
  //
  // Sequence:
  //  1. Pause auto-flush and await whatever flush was already in flight.
  //  2. Do one FINAL flush of the (still pre-invert) pending buffer. Abort
  //     entirely on failure — no labels are touched anywhere.
  //  3. Await the durable relabel RPC. Abort (no local swap) on failure.
  //     A `degraded: true` response (migration not applied yet) is treated
  //     as a soft success: apply the local+engine swap but surface a
  //     persistent warning — the AI report drawn from the DB may diverge.
  //  4. On success: flip the engine's mapper (future finals resolve
  //     correctly), swap every entry in local state, and broadcast a
  //     `relabel` event so follower tabs flip too (F12).
  //  5. Always unpause auto-flush and clear `inverting`.
  const invertSpeakers = useCallback(async () => {
    if (inverting) return // guard against a double-click re-entering the sequence
    setInverting(true)
    setInvertError(null)
    pausedForInvertRef.current = true
    try {
      // Step 2: whatever flush was already in flight at click time.
      await lastFlushRef.current.catch(() => false)

      // Step 3: one final flush of the pre-invert buffer.
      const flushed = await flushBuffer()
      if (!flushed) {
        setInvertError(INVERT_PREPARE_ERROR)
        return
      }

      // Step 4: the durable relabel RPC.
      let res: Response
      try {
        res = await fetch(`/api/consultations/${appointmentId}/transcript/relabel`, { method: 'PATCH' })
      } catch (err) {
        console.warn('[Speech] relabel PATCH failed (network):', err)
        setInvertError(INVERT_PREPARE_ERROR)
        return
      }
      if (!res.ok) {
        console.warn(`[Speech] relabel PATCH failed (${res.status})`)
        setInvertError(INVERT_PREPARE_ERROR)
        return
      }
      const data: { degraded?: boolean } = await res.json().catch(() => ({}))

      // Step 5: success (full or degraded) — apply the swap everywhere.
      engineRef.current?.invertSpeakers()
      invertedRef.current = !invertedRef.current
      setEntries((prev) => invertEntries(prev))
      // Finals that arrived DURING steps 2-4 sit in the pending buffer with
      // pre-invert labels; the RPC ran before they reached the DB, so they
      // must be flipped here or the resumed auto-flush persists them wrong
      // (UI right, DB wrong — poisons the AI draft, which trusts the DB).
      bufferRef.current = invertPendingSpeakers(bufferRef.current)
      channelRef.current?.send({ type: 'broadcast', event: 'relabel', payload: { type: 'relabel' } })

      if (data?.degraded) {
        setInvertWarning(INVERT_DEGRADED_WARNING)
      } else {
        setInvertWarning(null)
      }
    } finally {
      pausedForInvertRef.current = false
      setInverting(false)
    }
  }, [appointmentId, flushBuffer, inverting])

  return {
    state, entries, pause, resume, clear, invertSpeakers,
    inverting, invertError, invertWarning, diarizationActive,
  }
}
