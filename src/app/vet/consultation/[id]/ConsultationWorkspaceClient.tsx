'use client'

import React, { useEffect, useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useVideoCall } from '@/contexts/VideoCallContext'
import {
  ArrowLeft, PhoneOff, Save, User as UserIcon, Pill, Minimize2, Maximize2,
  MoreVertical, Mic, FileEdit, Stethoscope, X, Wifi
} from 'lucide-react'

import PetAvatar from '@/components/shared/PetAvatar'
import CreatePrescriptionModal from '@/components/prescriptions/CreatePrescriptionModal'
import ViewPrescriptionModal from '@/components/prescriptions/ViewPrescriptionModal'
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition'
import { emptyDraft, type ConsultationDraft, type DraftMedication, type DraftVaccine } from '@/lib/consultation-draft/contract'
import { draftToInformesPayload } from '@/lib/consultation-draft/mapper'
import { parsePartialDraft } from '@/lib/consultation-draft/partial-parser'
import { getPhaseControls, type SessionPhase } from '@/lib/consultation-workspace/session-phase'
import { getLocalDateString } from '@/lib/utils/time'

import type { AppointmentModality, AppointmentType } from '@/types/appointment-flow'
import type { Prescription } from '@/types'

import type {
  WorkspaceProps,
  TabId,
  SpeechState,
  DraftStatus,
  WidgetIAProps,
  WidgetTranscriptProps,
  WidgetInformeProps,
  WidgetRecetaProps,
} from './types'
import { StatusBadge } from './components/StatusBadge'
import { WidgetIA } from './components/WidgetIA'
import { WidgetTranscript } from './components/WidgetTranscript'
import { WidgetInforme } from './components/WidgetInforme'
import { WidgetReceta } from './components/WidgetReceta'
import { PreparationLobby } from './components/PreparationLobby'
import { useConnectionPing } from './hooks/useConnectionPing'

const TABS: { id: TabId; label: string; icon: React.ElementType }[] = [
  { id: 'ia',         label: 'IA',          icon: Mic },
  { id: 'transcript', label: 'Transcript',  icon: Stethoscope },
  { id: 'informe',    label: 'Informe',     icon: FileEdit },
  { id: 'receta',     label: 'Receta',      icon: Pill },
]





// Combines the two warning shapes the draft endpoints can return: `warning`
// (singular — degraded/migration-pending notice) and `warnings` (plural —
// per-field validator corrections) into a single displayable string.
function combineDraftWarnings(data: { warning?: unknown; warnings?: unknown }): string | null {
  const parts: string[] = []
  if (typeof data.warning === 'string' && data.warning.trim().length > 0) parts.push(data.warning)
  if (Array.isArray(data.warnings)) {
    const items = data.warnings.filter((w): w is string => typeof w === 'string' && w.trim().length > 0)
    if (items.length > 0) parts.push(`La IA descartó o corrigió algunos valores: ${items.join('; ')}`)
  }
  return parts.length > 0 ? parts.join(' ') : null
}

export default function ConsultationWorkspaceClient({ appointment, dateLabel }: WorkspaceProps) {
  const router = useRouter()
  const context = useVideoCall()
  const ping = useConnectionPing(context?.tokenData)

  // BUG-06 fix: derive with the repo convention (is_virtual || modality ===
  // 'videollamada') instead of trusting modality alone — legacy rows can
  // have is_virtual:true with modality:null and were being misclassified
  // as presencial (which also flips diarize:!isVideo). Same rationale as
  // the other 5 call sites fixed in commit d79c653.
  // Hoisted here (above useSpeechRecognition) so diarize:!isVideo can be
  // passed into the hook — diarization only makes sense for presencial's
  // single-mic/single-stream setup (see src/lib/stt/deepgram-engine.ts).
  const isVideo = appointment.is_virtual
    || (appointment.modality as AppointmentModality) === 'videollamada'
    || (appointment.appointment_type as AppointmentType) === 'inmediata'

  // ── Breakpoint detection ─────────────────────────────────────────────
  const [isMobile, setIsMobile] = useState(false)
  const [isTablet, setIsTablet] = useState(false)
  useEffect(() => {
    const check = () => {
      setIsMobile(window.innerWidth < 640)
      setIsTablet(window.innerWidth >= 640 && window.innerWidth < 1024)
    }
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  // ── Mobile UI State ──────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<TabId>('ia')
  const [showMobileMenu, setShowMobileMenu] = useState(false)
  const mobileMenuRef = useRef<HTMLDivElement>(null)

  // Close mobile menu on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target as Node)) {
        setShowMobileMenu(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // ── Prescription State ───────────────────────────────────────────────
  const [isPrescriptionModalOpen, setIsPrescriptionModalOpen] = useState(false)
  const [selectedPrescription, setSelectedPrescription] = useState<Prescription | null>(null)
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([])
  const [prescriptionError, setPrescriptionError] = useState<string | null>(null)

  const loadPrescriptions = useCallback(async () => {
    setPrescriptionError(null)
    try {
      const res = await fetch(`/api/vet/prescriptions?appointment_id=${appointment.id}&pet_id=${appointment.pet_id}`)
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.error || `Error ${res.status} al cargar recetas`)
      }
      const data = await res.json()
      setPrescriptions(data.prescriptions || [])
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al cargar recetas'
      setPrescriptionError(msg)
      console.error('[ConsultationWorkspace] Error fetching prescriptions:', err)
    }
  }, [appointment.id, appointment.pet_id])

  useEffect(() => { loadPrescriptions() }, [loadPrescriptions])

  // ── Workspace session phase ──────────────────────────────────────────
  // Decoupled from the video call: "Finalizar consulta" closes the call and
  // moves the session into 'wrap-up', but the vet stays in the workspace to
  // finish the transcript/draft/prescriptions. See
  // src/lib/consultation-workspace/session-phase.ts and
  // architecture/consultation-end-flow.
  const isTerminalAppointment = ['completed', 'cancelled', 'expired'].includes(appointment.status)
  const [sessionPhase, setSessionPhase] = useState<SessionPhase>(isTerminalAppointment ? 'wrap-up' : 'in-call')
  // Vet-controlled dictation toggle, only meaningful once in wrap-up — lets
  // the vet re-enable STT after the call closed to keep dictating notes into
  // the same transcript. Ignored by getPhaseControls while in-call.
  const [wrapUpDictation, setWrapUpDictation] = useState(false)
  const phaseControls = getPhaseControls(sessionPhase, !!context?.isOpen, wrapUpDictation)

  // ── Speech Recognition ───────────────────────────────────────────────
  const {
    state: speechState, entries: speechEntries, pause: pauseSpeech, resume: resumeSpeech,
    clear: clearSpeech, invertSpeakers, inverting, invertError, invertWarning, diarizationActive,
  } = useSpeechRecognition({
    appointmentId: appointment.id,
    role: 'vet',
    enabled: phaseControls.sttEnabled,
    diarize: !isVideo,
  })

  // Hard start/stop for wrap-up dictation — flips `wrapUpDictation`, which
  // flips the hook's `enabled` prop and fully tears down/re-creates the STT
  // engine (fresh Web Lock + Deepgram socket). Confirmed safe: the engine
  // lifecycle effect nulls engineRef/lockHandleRef on every teardown before
  // re-init, and the seed-on-reopen fetch dedupes by id via
  // mergeSeededEntries, so re-enabling never leaves stale state or
  // duplicates transcript entries.
  const toggleWrapUpDictation = useCallback(() => {
    setWrapUpDictation((prev) => !prev)
  }, [])

  const transcriptScrollRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    // Scroll only the transcript panel, never the page: scrollIntoView on a
    // sentinel scrolls every scrollable ancestor (including the document).
    const el = transcriptScrollRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [speechEntries])

  // ── AI Report Draft ───────────────────────────────────────────────────
  const [draft, setDraft] = useState<ConsultationDraft | null>(null)
  const [draftStatus, setDraftStatus] = useState<DraftStatus>('idle')
  const [draftError, setDraftError] = useState<string | null>(null)
  const [draftWarning, setDraftWarning] = useState<string | null>(null)
  // True once the vet has edited the draft since it was (re)generated —
  // gates the "Regenerar" confirm dialog (F-G) so a stray click can't
  // silently discard unsaved edits.
  const [draftDirty, setDraftDirty] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [confirmError, setConfirmError] = useState<string | null>(null)
  const [savedRecordId, setSavedRecordId] = useState<string | null>(null)
  // Live preview of the in-flight SSE token stream — see startStream()
  // below. Only ever a display-only merge over `draft` (see displayDraft);
  // real edits/PATCH always operate on `draft`, never on this.
  const [streamingDraft, setStreamingDraft] = useState<Partial<ConsultationDraft> | null>(null)

  const [clinicalSnapshots, setClinicalSnapshots] = useState<string[]>([])
  const [previewSnapshot, setPreviewSnapshot] = useState<string | null>(null)

  useEffect(() => {
    const handleSnapshot = (e: Event) => {
      const customEv = e as CustomEvent
      if (customEv.detail?.dataUrl) {
        setClinicalSnapshots(prev => [...prev, customEv.detail.dataUrl])
      }
    }
    window.addEventListener('pf:clinical_snapshot', handleSnapshot)
    return () => window.removeEventListener('pf:clinical_snapshot', handleSnapshot)
  }, [])

  const draftUrl = `/api/consultations/${appointment.id}/draft`
  const streamUrl = `${draftUrl}/stream`
  const draftRef = useRef<ConsultationDraft | null>(null)
  useEffect(() => { draftRef.current = draft }, [draft])
  // Mirrors draftRef's pattern — the auto-trigger's setTimeout callback
  // fires up to 8s after it was scheduled, so it needs the CURRENT
  // draftDirty/draftStatus at fire time, not whatever was in scope when the
  // effect ran.
  const draftDirtyRef = useRef(false)
  useEffect(() => { draftDirtyRef.current = draftDirty }, [draftDirty])
  const draftStatusRef = useRef<DraftStatus>('idle')
  useEffect(() => { draftStatusRef.current = draftStatus }, [draftStatus])
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const activeStreamAbortRef = useRef<AbortController | null>(null)
  const autoStreamTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastStreamStartedAtRef = useRef(0)

  // Crash-recovery hydration — GET the persisted draft when the consult opens.
  useEffect(() => {
    if (!context?.isOpen) return
    let cancelled = false
    setDraftStatus('loading')
    fetch(draftUrl)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return
        if (data?.draft) {
          setDraft(data.draft as ConsultationDraft)
          // F-B: a 'consumed' draft already produced an informe — rehydrate
          // that status so it renders as "already created" instead of
          // becoming confirmable again after a reload/crash recovery.
          setDraftStatus(data.status === 'consumed' ? 'consumed' : 'ready')
          setDraftDirty(false)
        } else {
          setDraftStatus('idle')
        }
        const warning = combineDraftWarnings(data ?? {})
        if (warning) setDraftWarning(warning)
      })
      .catch(() => { if (!cancelled) setDraftStatus('idle') })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [context?.isOpen, appointment.id])

  const flushDraftNow = useCallback((next: ConsultationDraft) => {
    if (autosaveTimerRef.current) { clearTimeout(autosaveTimerRef.current); autosaveTimerRef.current = null }
    fetch(draftUrl, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patch: next }),
      keepalive: true,
    }).then((res) => res.json()).then((data) => {
      const warning = combineDraftWarnings(data ?? {})
      if (warning) setDraftWarning(warning)
    }).catch(() => {})

  }, [draftUrl])

  // Debounced autosave — persists every draft edit ~2s after the last
  // keystroke so a power cut / closed tab loses at most a few seconds of
  // editing, matching the transcript's own durability guarantee.
  const scheduleAutosave = useCallback((next: ConsultationDraft) => {
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current)
    autosaveTimerRef.current = setTimeout(() => flushDraftNow(next), 2000)
     
  }, [flushDraftNow])

  useEffect(() => {
    const handler = () => { if (draftRef.current) flushDraftNow(draftRef.current) }
    window.addEventListener('pagehide', handler)
    return () => {
      window.removeEventListener('pagehide', handler)
      // F-C: pagehide does NOT fire on SPA navigation (router.push), so
      // without an explicit flush here the pending debounced autosave is
      // just discarded — mirrors useSpeechRecognition's flushBufferBeacon
      // cleanup, which flushes the transcript tail on unmount for the same
      // reason. flushDraftNow already clears the pending timer itself.
      if (draftRef.current) {
        flushDraftNow(draftRef.current)
      } else if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current)
      }
    }

  }, [flushDraftNow])

  const generateDraft = useCallback(async () => {
    // A manual "Generar borrador" click always wins over a background
    // auto-triggered stream — abort it and cancel any pending auto-trigger
    // timer so the two generations never run concurrently (see Fix 3).
    if (activeStreamAbortRef.current) {
      activeStreamAbortRef.current.abort()
      activeStreamAbortRef.current = null
    }
    if (autoStreamTimerRef.current) {
      clearTimeout(autoStreamTimerRef.current)
      autoStreamTimerRef.current = null
    }
    setDraftStatus('generating')
    setDraftError(null)
    try {
      const res = await fetch(draftUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entries: speechEntries }),
      })
      const data = await res.json()
      if (!res.ok) {
        setDraftError(data.error || 'No se pudo generar el borrador')
        setDraftStatus('error')
        return
      }
      setDraft(data.draft as ConsultationDraft)
      setDraftStatus('ready')
      setDraftDirty(false)
      setDraftWarning(combineDraftWarnings(data ?? {}))
    } catch (e) {
      setDraftError(e instanceof Error ? e.message : 'Error al generar el borrador')
      setDraftStatus('error')
    }

  }, [draftUrl, speechEntries])

  // F-G: "Regenerar" used to overwrite unsaved vet edits with a single
  // click. Gate it behind a confirmation once the draft has been edited
  // since it was (re)generated — matches the existing dirty-confirm pattern
  // (see VetTeamCard.tsx). Still used as the handler for the initial
  // "Generar borrador" click (draft === null, no dirty state to lose).
  //
  // No manual "Regenerar" button is rendered in WidgetInforme: the
  // auto-streaming trigger below (see startStream and its silence/interval
  // effect) now covers that case with a single generation path. This
  // function stays fully implemented and reachable so a manual button can
  // be wired back in later without redoing this logic.
  const regenerateDraft = useCallback(() => {
    if (draftDirty && !window.confirm('Hay cambios sin guardar en el borrador. ¿Regenerar de todos modos? Se perderán las ediciones.')) {
      return
    }
    generateDraft()
  }, [draftDirty, generateDraft])

  // Silent SSE-driven generation used by the auto-trigger effect below.
  // Unlike generateDraft(), this never blocks the whole panel once a draft
  // already exists — it flips draftStatus to 'streaming' (small banner
  // only) instead of 'generating' (full-panel spinner). The very first
  // draft (draft === null) still uses the full spinner, matching the
  // existing "Generar borrador" button UX exactly.
  const startStream = useCallback(async (isRetry = false): Promise<void> => {
    // Final guard against a race between scheduling and execution: the
    // auto-trigger effect already checks draftDirtyRef before calling this,
    // but the vet may have started editing in the gap between that check and
    // this async function actually running (or, on retry, since the failed
    // attempt started).
    if (draftDirtyRef.current) return

    // Abort whatever stream is currently in flight — its own read loop will
    // see an AbortError and return quietly (see the catch block below).
    if (activeStreamAbortRef.current) activeStreamAbortRef.current.abort()
    const controller = new AbortController()
    activeStreamAbortRef.current = controller

    const hadDraft = draftRef.current !== null
    setDraftStatus(hadDraft ? 'streaming' : 'generating')
    if (!isRetry) setDraftError(null)

    try {
      const res = await fetch(streamUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entries: speechEntries }),
        signal: controller.signal,
      })
      if (!res.ok || !res.body) {
        throw new Error('No se pudo iniciar el streaming del borrador')
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let finished = false

      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const frames = buffer.split('\n\n')
        buffer = frames.pop() ?? ''
        for (const frame of frames) {
          for (const line of frame.split('\n')) {
            const trimmed = line.trim()
            if (!trimmed.startsWith('data:')) continue
            const dataStr = trimmed.slice('data:'.length).trim()
            if (!dataStr) continue
            let payload: { delta?: string; done?: boolean; draft?: ConsultationDraft; warnings?: string[]; degraded?: boolean; warning?: string; error?: string; code?: string }
            try {
              payload = JSON.parse(dataStr)
            } catch {
              continue
            }
            if (payload.error) {
              throw new Error(payload.error)
            } else if (payload.done) {
              finished = true
              if (draftDirtyRef.current) {
                // The vet made unsaved edits while this background stream
                // was running — their edits are the source of truth (and
                // already flowing through the autosave path). Drop this
                // now-stale result instead of reverting them.
                setStreamingDraft(null)
                setDraftStatus('ready')
                return
              }
              setDraft(payload.draft ?? null)
              setDraftStatus('ready')
              setStreamingDraft(null)
              setDraftDirty(false)
              setDraftWarning(combineDraftWarnings(payload ?? {}))
            } else if (payload.delta !== undefined) {
              if (draftDirtyRef.current) {
                // Same race, mid-stream: the vet started typing since this
                // stream began — stop applying deltas so their keystrokes
                // aren't visually reverted, and clear the stale preview.
                setStreamingDraft(null)
                controller.abort()
                return
              }
              setStreamingDraft(parsePartialDraft(payload.delta))
            }
          }
        }
      }

      if (!finished) {
        throw new Error('El streaming del borrador finalizó sin completar')
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        // We aborted this ourselves to start a newer stream — not a
        // failure, leave draftStatus exactly as the newer call is setting it.
        return
      }
      if (!isRetry) {
        // Retry once, silently, before surfacing anything to the vet. Clear
        // the stale partial preview from the failed attempt so it doesn't
        // linger on screen until the retry's first delta arrives.
        setStreamingDraft(null)
        return startStream(true)
      }
      console.error('[ConsultationWorkspace] draft stream failed:', e)
      setDraftError(e instanceof Error ? e.message : 'Error al generar el borrador')
      setDraftStatus('error')
      setStreamingDraft(null)
    }
  }, [streamUrl, speechEntries])

  // Debounced auto-trigger: once the finalized transcript has been quiet
  // for a few seconds, silently (re)stream the draft in the background —
  // this is what lets the informe fill in live during the call instead of
  // only on a manual click. Guarded so it never fires over unsaved edits or
  // a pending autosave, and throttled so a busy dictation doesn't hammer
  // the AI provider on every sentence.
  const finalizedSpeechEntries = speechEntries.filter((e) => !e.interim)
  const finalizedSignature = finalizedSpeechEntries.map((e) => e.id).join(',')
  const AUTO_STREAM_SILENCE_MS = 8000
  const AUTO_STREAM_MIN_INTERVAL_MS = 45000

  useEffect(() => {
    if (!phaseControls.sttEnabled) return
    if (finalizedSpeechEntries.length === 0) return

    if (autoStreamTimerRef.current) clearTimeout(autoStreamTimerRef.current)
    autoStreamTimerRef.current = setTimeout(() => {
      autoStreamTimerRef.current = null
      const now = Date.now()
      if (now - lastStreamStartedAtRef.current < AUTO_STREAM_MIN_INTERVAL_MS) return
      if (draftDirtyRef.current) return
      if (draftStatusRef.current === 'consumed') return
      // A generation — manual or automatic — is already in progress; never
      // start a second one concurrently (see Fix 3).
      if (draftStatusRef.current === 'generating' || draftStatusRef.current === 'streaming') return
      if (autosaveTimerRef.current != null) return
      lastStreamStartedAtRef.current = now
      startStream()
    }, AUTO_STREAM_SILENCE_MS)

    return () => {
      if (autoStreamTimerRef.current) { clearTimeout(autoStreamTimerRef.current); autoStreamTimerRef.current = null }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finalizedSignature, phaseControls.sttEnabled])

  // Abort any active stream and clear its timer on unmount.
  useEffect(() => {
    return () => {
      if (autoStreamTimerRef.current) clearTimeout(autoStreamTimerRef.current)
      if (activeStreamAbortRef.current) activeStreamAbortRef.current.abort()
    }
  }, [])

  const updateDraftField = useCallback(<K extends keyof ConsultationDraft>(field: K, value: ConsultationDraft[K]) => {
    setDraft((prev) => {
      const base = prev ?? emptyDraft()
      const next = { ...base, [field]: value }
      scheduleAutosave(next)
      return next
    })
    setDraftDirty(true)
  }, [scheduleAutosave])

  const updateMed = useCallback((index: number, field: keyof DraftMedication, value: string) => {
    setDraft((prev) => {
      const base = prev ?? emptyDraft()
      const meds = base.medications.map((m, i) => (i === index ? { ...m, [field]: value } : m))
      const next = { ...base, medications: meds }
      scheduleAutosave(next)
      return next
    })
    setDraftDirty(true)
  }, [scheduleAutosave])

  const addMed = useCallback(() => {
    setDraft((prev) => {
      const base = prev ?? emptyDraft()
      const next = { ...base, medications: [...base.medications, { name: '', dose: '', route: '', frequency: '', duration: '' }] }
      scheduleAutosave(next)
      return next
    })
    setDraftDirty(true)
  }, [scheduleAutosave])

  const removeMed = useCallback((index: number) => {
    setDraft((prev) => {
      const base = prev ?? emptyDraft()
      const next = { ...base, medications: base.medications.filter((_, i) => i !== index) }
      scheduleAutosave(next)
      return next
    })
    setDraftDirty(true)
  }, [scheduleAutosave])

  // Mirrors updateMed/addMed/removeMed 1:1 for vaccines — same edit/add/
  // remove pattern, same autosave/dirty wiring, only the DraftVaccine shape
  // (and its extra next_date/dose_type/lot fields) differs.
  const updateVaccine = useCallback((index: number, field: keyof DraftVaccine, value: string) => {
    setDraft((prev) => {
      const base = prev ?? emptyDraft()
      const vaccines = base.vaccines.map((v, i) => (i === index ? { ...v, [field]: value } : v))
      const next = { ...base, vaccines }
      scheduleAutosave(next)
      return next
    })
    setDraftDirty(true)
  }, [scheduleAutosave])

  const addVaccine = useCallback(() => {
    setDraft((prev) => {
      const base = prev ?? emptyDraft()
      const next = { ...base, vaccines: [...base.vaccines, { name: '', lot: '', next_date: '', expiration_date: '', dose_type: '' }] }
      scheduleAutosave(next)
      return next
    })
    setDraftDirty(true)
  }, [scheduleAutosave])

  const removeVaccine = useCallback((index: number) => {
    setDraft((prev) => {
      const base = prev ?? emptyDraft()
      const next = { ...base, vaccines: base.vaccines.filter((_, i) => i !== index) }
      scheduleAutosave(next)
      return next
    })
    setDraftDirty(true)
  }, [scheduleAutosave])

  const confirmDraft = useCallback(async () => {
    if (!draft) return
    setConfirming(true)
    setConfirmError(null)
    const rawApptDate = appointment.appointment_date
    const isPlaceholder = !rawApptDate || rawApptDate <= '2000-01-01'
    const safeVisitDate = isPlaceholder
      ? (appointment.created_at ? appointment.created_at.split('T')[0] : getLocalDateString(new Date(), 'Europe/Madrid'))
      : rawApptDate.split('T')[0]
    const mapped = draftToInformesPayload(draft, { pet_id: appointment.pet_id, visit_date: safeVisitDate })
    if (!mapped.ok) {
      setConfirmError(mapped.error)
      setConfirming(false)
      return
    }
    try {
      const res = await fetch('/api/vet/informes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...mapped.payload, appointment_id: appointment.id, is_published: false }),
      })
      const data = await res.json()
      if (!res.ok || !data.record) {
        setConfirmError(data.error || 'No se pudo crear el informe')
        setConfirming(false)
        return
      }
      setSavedRecordId(data.record.id as string)
      setDraftStatus('consumed')
      // Mark the draft consumed — best-effort, non-blocking. The informe is
      // created as is_published:false; publishing stays a separate,
      // explicit vet action in the informes UI (never auto-published here).
      // Server-side this transition is now STICKY (F-B): once persisted as
      // 'consumed', the PATCH endpoint rejects anything that would regress
      // it back to 'ready', so a racing autosave can no longer resurrect a
      // consumed draft into a confirmable one.
      fetch(draftUrl, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patch: {}, status: 'consumed' }),
      }).catch(() => {})
    } catch (e) {
      setConfirmError(e instanceof Error ? e.message : 'Error al crear el informe')
    } finally {
      setConfirming(false)
    }
     
  }, [draft, appointment.id, appointment.pet_id, appointment.appointment_date, appointment.created_at, draftUrl])

  // ── Timer ────────────────────────────────────────────────────────────
  const [timer, setTimer] = useState(0)

  useEffect(() => {
    let interval: NodeJS.Timeout
    if (context?.isOpen) {
      interval = setInterval(() => setTimer(t => t + 1), 1000)
    }
    return () => clearInterval(interval)
  }, [context?.isOpen])

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600)
    const m = Math.floor((seconds % 3600) / 60)
    const s = seconds % 60
    const parts = []
    if (h > 0) parts.push(h.toString().padStart(2, '0'))
    parts.push(m.toString().padStart(2, '0'))
    parts.push(s.toString().padStart(2, '0'))
    return parts.join(':')
  }

  // ── Handlers ─────────────────────────────────────────────────────────

  // "Finalizar consulta" (red): cuts only the video call — the tutor
  // disconnects and STT stops — but the vet stays in the workspace to
  // review the transcript, generate/edit the draft and confirm the informe.
  const handleFinalizarConsulta = async () => {
    // Flip the phase first so STT/video turn off immediately (before the
    // async closeCall resolves), matching the instant hang-up feel.
    setSessionPhase('wrap-up')
    if (context) await context.closeCall()
  }

  // "Guardar y finalizar" (green): final flush of transcript + draft, closes
  // the call if still open, then exits. Does NOT auto-generate the draft —
  // on reopen the vet generates it from the persisted transcript.
  const handleGuardarYFinalizar = async () => {
    setSessionPhase('wrap-up')
    // Always attempt to close the call — even if context is unexpectedly null
    if (context) await context.closeCall()
    if (draftRef.current) flushDraftNow(draftRef.current)
    // Best-effort: mark the appointment completed so it drops off the vet's
    // pending agenda and the owner gets the "Consulta completada" email.
    // Never blocks the exit — the informe/draft save above is the critical
    // operation, and a failed PATCH here leaves the appointment no worse
    // off than before this wiring existed. Skipped for appointments already
    // in a terminal state (no extra fetch — uses the in-scope appointment).
    if (!['completed', 'cancelled', 'expired'].includes(appointment.status)) {
      fetch(`/api/appointments/${appointment.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'completed' }),
        keepalive: true,
      }).then((res) => {
        if (!res.ok) console.warn('[ConsultationWorkspace] Failed to mark appointment completed:', res.status)
      }).catch((err) => console.warn('[ConsultationWorkspace] Failed to mark appointment completed:', err))
    }
    if (window.opener) window.close()
    else router.push(`/vet/appointments/${appointment.id}`)
  }

  // ── PREPARATION STATE ────────────────────────────────────────────────
  if (!context?.isOpen && sessionPhase !== 'wrap-up') {
    return (
      <PreparationLobby
        isMobile={isMobile}
        appointment={appointment}
        context={context}
        dateLabel={dateLabel}
        isVideo={isVideo}
        onCancel={() => { window.close(); if (!window.opener) router.back() }}
        onEnterReview={() => setSessionPhase('wrap-up')}
      />
    )
  }

  // ── GRID COLUMNS ─────────────────────────────────────────────────────
  // Con video: 4 columnas balanceadas (video, ia, transcript, informe amplio).
  // En PiP o sin video: 3 columnas normales.
  const desktopGridCols = (isVideo && !context?.isPiP)
    ? 'minmax(280px, 1.2fr) minmax(180px, 0.75fr) minmax(240px, 1fr) minmax(300px, 1.35fr)'
    : 'minmax(200px, 0.75fr) minmax(260px, 1fr) minmax(340px, 1.4fr)'

  const desktopGridRows = 'minmax(480px, 1fr) auto'

  const tabletGridCols = '1fr 1fr'
  const tabletGridRows = isVideo ? 'auto auto auto auto' : 'auto auto auto'

  // ── Shared widget props ───────────────────────────────────────────────
  const widgetIAProps: WidgetIAProps = {
    isMobile,
    speechState: speechState as SpeechState,
    pauseSpeech,
    resumeSpeech,
    wrapUpPhase: sessionPhase === 'wrap-up',
    wrapUpDictating: wrapUpDictation,
    onToggleWrapUpDictation: toggleWrapUpDictation,
  }
  // F5 (BLOCKING): the ⇄ control only makes sense against the ACTIVE
  // engine actually diarizing — `!isVideo` alone used to also show it while
  // the Web Speech fallback (or no engine yet) was active, where inverting
  // is a silent no-op.
  const canInvertSpeakers = !isVideo && diarizationActive
  const widgetTranscriptProps: WidgetTranscriptProps = {
    isMobile,
    speechEntries,
    clearSpeech,
    transcriptScrollRef,
    canInvertSpeakers,
    onInvertSpeakers: invertSpeakers,
    inverting,
    invertError,
    invertWarning,
  }
  // Preview-only merge so rendered fields don't blank out mid-stream. Manual
  // edits/PATCH always target the real `draft` state (see updateDraftField
  // et al.) — this merged value is only ever handed to the read/edit form
  // below for display.
  const displayDraft = streamingDraft ? ({ ...draft, ...streamingDraft } as ConsultationDraft) : draft
  const widgetInformeProps: WidgetInformeProps = {
    isMobile,
    draft: displayDraft,
    draftStatus,
    draftError,
    draftWarning,
    onGenerate: regenerateDraft,
    onFieldChange: updateDraftField,
    onMedChange: updateMed,
    onAddMed: addMed,
    onRemoveMed: removeMed,
    onVaccineChange: updateVaccine,
    onAddVaccine: addVaccine,
    onRemoveVaccine: removeVaccine,
    onConfirm: confirmDraft,
    confirming,
    confirmError,
    inverting,
    savedRecordId,
  }
  const widgetRecetaProps: WidgetRecetaProps = {
    isMobile,
    prescriptions,
    prescriptionError,
    loadPrescriptions,
    onOpenCreate: () => setIsPrescriptionModalOpen(true),
    onSelectPrescription: setSelectedPrescription,
  }

  // ── ACTIVE STATE RENDER ──────────────────────────────────────────────
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#f8fafc', overflow: 'hidden' }}>

      {/* ── HEADER ───────────────────────────────────────────────────── */}
      {isMobile ? (
        /* Mobile Header */
        <header style={{ background: '#fff', borderBottom: '1px solid #e2e8f0', flexShrink: 0 }}>
          {/* Row 1 */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 16px', gap: 8 }}>
            <button onClick={() => window.close()} style={{ display: 'flex', alignItems: 'center', color: '#64748b', background: 'none', border: 'none', cursor: 'pointer', padding: 4, flexShrink: 0 }}>
              <ArrowLeft size={20} />
            </button>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, minWidth: 0 }}>
              <PetAvatar photoUrl={appointment.pets?.photo_url ?? null} species={appointment.pets?.species ?? ''} size={28} />
              <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--vp-ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {appointment.pets?.name}
              </span>
              <StatusBadge callError={context?.callError ?? null} compact />
            </div>
            {/* ··· Menu */}
            <div style={{ position: 'relative' }} ref={mobileMenuRef}>
              <button
                onClick={() => setShowMobileMenu(!showMobileMenu)}
                style={{ display: 'flex', alignItems: 'center', color: '#64748b', background: 'none', border: 'none', cursor: 'pointer', padding: 4, flexShrink: 0 }}
              >
                <MoreVertical size={20} />
              </button>
              {showMobileMenu && (
                <div style={{
                  position: 'absolute', top: '100%', right: 0, marginTop: 4, zIndex: 50,
                  background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12,
                  boxShadow: '0 8px 24px rgba(0,0,0,0.12)', padding: 8, minWidth: 180
                }}>
                  <div style={{ padding: '8px 12px', fontSize: 12, color: '#94a3b8', fontWeight: 600, letterSpacing: 0.5 }}>DURACIÓN</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px' }}>
                    <div style={{ fontSize: 15, color: 'var(--vp-ink)', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{formatTime(timer)}</div>
                    {ping !== null && (
                      <span style={{ color: ping > 200 ? '#ef4444' : ping > 100 ? '#f59e0b' : '#10b981', display: 'flex', alignItems: 'center' }}>
                        <Wifi size={16} />
                      </span>
                    )}
                  </div>
                  <div style={{ height: 1, background: '#f1f5f9', margin: '8px 0' }} />
                  <button
                    onClick={() => { context?.setPiP(!context.isPiP); setShowMobileMenu(false) }}
                    style={{ width: '100%', textAlign: 'left', padding: '10px 12px', background: 'none', border: 'none', fontSize: 14, fontWeight: 600, color: '#475569', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, borderRadius: 8 }}
                  >
                    {context?.isPiP ? <Maximize2 size={16} /> : <Minimize2 size={16} />}
                    {context?.isPiP ? 'Restaurar video' : 'PiP'}
                  </button>
                </div>
              )}
            </div>
          </div>
          {/* Row 2 — Patient strip */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 16px 10px', gap: 12 }}>
            <div style={{ fontSize: 12, color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {appointment.pets?.species} • {appointment.pets?.breed} • {appointment.pets?.weight ? `${appointment.pets.weight} kg` : '—'}
            </div>
            <button
              onClick={() => window.open(`/vet/pets/${appointment.pet_id}`, '_blank')}
              style={{ fontSize: 12, fontWeight: 600, color: 'var(--vp-brand)', background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0, display: 'flex', alignItems: 'center', gap: 4 }}
            >
              Ver ficha →
            </button>
          </div>
        </header>
      ) : (
        /* Desktop/Tablet Header */
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: isTablet ? '12px 16px' : '14px 24px', background: '#fff', borderBottom: '1px solid #e2e8f0', flexShrink: 0, gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: isTablet ? 10 : 20, minWidth: 0, flexShrink: 1 }}>
            <button onClick={() => window.close()} style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#64748b', fontSize: 13, fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0, whiteSpace: 'nowrap' }}>
              <ArrowLeft size={16} /> {isTablet ? '' : 'Volver a citas'}
            </button>
            <div style={{ width: 1, height: 20, background: '#e2e8f0', flexShrink: 0 }} />
            <h1 style={{ fontSize: isTablet ? 14 : 17, color: 'var(--vp-ink)', margin: 0, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              Consulta por videollamada
            </h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
              <StatusBadge callError={context?.callError ?? null} />
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 13, color: '#64748b', fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                  {formatTime(timer)}
                </span>
                {ping !== null && (
                  <span style={{ color: ping > 200 ? '#ef4444' : ping > 100 ? '#f59e0b' : '#10b981', display: 'flex', alignItems: 'center' }}>
                    <Wifi size={16} />
                  </span>
                )}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <button
              onClick={() => context?.setPiP(!context.isPiP)}
              style={{ display: 'flex', alignItems: 'center', gap: 6, padding: isTablet ? '6px 10px' : '7px 14px', background: context?.isPiP ? '#e2e8f0' : '#f8fafc', color: '#475569', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}
            >
              {context?.isPiP ? <Maximize2 size={15} /> : <Minimize2 size={15} />}
              {!isTablet && (context?.isPiP ? 'Restaurar' : 'PiP')}
            </button>
            {phaseControls.showFinalizarConsulta && (
              <button onClick={handleFinalizarConsulta} style={{ padding: isTablet ? '6px 10px' : '7px 14px', border: '1px solid #fca5a5', background: '#fff', color: '#ef4444', borderRadius: 8, fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                <PhoneOff size={15} /> {!isTablet && 'Finalizar'}
              </button>
            )}
            <button onClick={handleGuardarYFinalizar} style={{ padding: isTablet ? '6px 10px' : '7px 14px', background: '#10b981', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', whiteSpace: 'nowrap' }}>
              <Save size={15} /> {!isTablet && 'Guardar y finalizar'}
            </button>
          </div>
        </header>
      )}

      {/* ── MOBILE: TAB BAR ─────────────────────────────────────────── */}
      {isMobile && (
        <div style={{ display: 'flex', background: '#fff', borderBottom: '1px solid #e2e8f0', flexShrink: 0 }}>
          {TABS.map(tab => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                  gap: 3, padding: '10px 4px', background: 'none', border: 'none', cursor: 'pointer',
                  borderBottom: isActive ? `2px solid var(--vp-brand)` : '2px solid transparent',
                  color: isActive ? 'var(--vp-brand)' : '#94a3b8',
                  transition: 'color 0.15s',
                  position: 'relative'
                }}
              >
                <Icon size={18} />
                <span style={{ fontSize: 10, fontWeight: 600 }}>{tab.label}</span>
                {tab.id === 'receta' && prescriptions.length > 0 && (
                  <span style={{
                    position: 'absolute', top: 6, right: '20%',
                    width: 14, height: 14, borderRadius: '50%', background: 'var(--vp-brand)',
                    color: '#fff', fontSize: 9, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center'
                  }}>
                    {prescriptions.length}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}

      {/* ── MAIN CONTENT ─────────────────────────────────────────────── */}
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        
        {/* ── UNIFIED RESPONSIVE WORKSPACE CONTAINER ── */}
        <div style={{ flex: 1, overflowY: isMobile ? 'hidden' : 'auto', padding: isMobile ? 0 : (isTablet ? 16 : 24), display: 'flex', flexDirection: 'column' }}>
          <div style={{ maxWidth: 1600, width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: isMobile ? 0 : 20, flex: 1, height: isMobile ? '100%' : 'auto' }}>
            
            {/* Patient & Tutor Info Header (Hidden on Mobile) */}
            {!isMobile && (
              <div style={{ background: '#fff', borderRadius: 16, padding: isTablet ? '12px 16px' : '16px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.02)', gap: 16, minWidth: 0 }}>
                <div style={{ display: 'flex', gap: isTablet ? 16 : 36, alignItems: 'center', minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', gap: 14, alignItems: 'center', minWidth: 0, flexShrink: 1 }}>
                    <PetAvatar photoUrl={appointment.pets?.photo_url ?? null} species={appointment.pets?.species ?? ''} size={isTablet ? 44 : 56} />
                    <div style={{ minWidth: 0, overflow: 'hidden' }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', letterSpacing: 0.5, marginBottom: 2 }}>MASCOTA</div>
                      <h2 style={{ margin: 0, fontSize: isTablet ? 15 : 18, color: 'var(--vp-coral)', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{appointment.pets?.name}</h2>
                      <div style={{ fontSize: isTablet ? 12 : 13, color: '#64748b', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {appointment.pets?.species || 'Desconocida'} • {appointment.pets?.breed || 'Mestizo'} • {appointment.pets?.weight ? `${appointment.pets.weight} kg` : 'Peso no reg.'}
                      </div>
                    </div>
                  </div>
                  <div style={{ width: 1, height: isTablet ? 32 : 40, background: '#e2e8f0', flexShrink: 0 }} />
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', minWidth: 0, flexShrink: 1 }}>
                    <div style={{ width: isTablet ? 36 : 40, height: isTablet ? 36 : 40, borderRadius: '50%', background: 'rgba(59, 169, 156, 0.1)', color: 'var(--vp-coral)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
                      {appointment.profiles?.avatar_url ? <img src={appointment.profiles.avatar_url} alt="Tutor avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <UserIcon size={isTablet ? 16 : 20} />}
                    </div>
                    <div style={{ minWidth: 0, overflow: 'hidden' }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', letterSpacing: 0.5, marginBottom: 2 }}>TUTOR</div>
                      <h2 style={{ margin: 0, fontSize: isTablet ? 13 : 16, color: 'var(--vp-ink)', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{appointment.profiles?.full_name || 'Tutor'}</h2>
                      <div style={{ fontSize: 11, color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{appointment.profiles?.email}</div>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => window.open(`/vet/pets/${appointment.pet_id}`, '_blank')}
                  style={{ padding: isTablet ? '6px 12px' : '8px 16px', border: '1px solid #e2e8f0', background: '#fff', color: '#475569', borderRadius: 8, fontSize: isTablet ? 12 : 13, fontWeight: 600, cursor: 'pointer', flexShrink: 0, whiteSpace: 'nowrap' }}
                >
                  Ver ficha completa
                </button>
              </div>
            )}

            {/* Main Layout Grid */}
            <div style={{
              display: isMobile ? 'flex' : 'grid',
              flexDirection: isMobile ? 'column' : undefined,
              gridTemplateColumns: isTablet ? tabletGridCols : desktopGridCols,
              gridTemplateRows: isMobile ? undefined : (isTablet ? tabletGridRows : desktopGridRows),
              gap: isMobile ? 0 : 16,
              flex: 1,
              height: isMobile ? '100%' : 'auto',
              minHeight: 0,
              transition: 'all 0.3s ease'
            }}>
              {/* The ONE and ONLY Video Sentinel Container */}
              {isVideo && (
                <div style={{
                  gridColumn: isMobile ? undefined : (isTablet ? '1 / span 2' : '1'),
                  gridRow: isMobile ? undefined : (isTablet ? '1' : '1 / span 2'),
                  height: 'auto',
                  display: context?.isPiP ? 'none' : 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  alignSelf: isMobile ? undefined : 'start',
                  overflow: 'hidden',
                  minWidth: 0,
                }}>
                  <div style={{
                    height: isMobile ? 'min(220px, 32vh)' : (isTablet ? 240 : 260),
                    maxHeight: 280,
                    background: '#111827',
                    borderRadius: isMobile ? 0 : 16,
                    overflow: 'hidden',
                    position: 'relative',
                    width: '100%',
                    boxShadow: isMobile ? undefined : '0 4px 6px -1px rgba(0,0,0,0.1)',
                    contain: 'strict',
                  }}>
                    <div
                      id={`video-sentinel-${appointment.id}`}
                      style={{
                        width: '100%',
                        height: '100%',
                        position: 'relative',
                      }}
                    >
                      {context?.isPiP && (
                        <div style={{
                          position: 'absolute',
                          inset: 0,
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 8,
                          color: '#94a3b8',
                          padding: 16,
                          textAlign: 'center',
                          background: 'rgba(15, 23, 42, 0.95)',
                          zIndex: 2
                        }}>
                          <Maximize2 size={24} color="var(--vp-coral)" />
                          <span style={{ fontSize: 13, fontWeight: 600, color: '#f1f5f9' }}>Llamada en ventana flotante</span>
                          <button
                            type="button"
                            onClick={() => context?.setPiP(false)}
                            style={{
                              marginTop: 4,
                              padding: '6px 14px',
                              borderRadius: 8,
                              border: 'none',
                              background: 'var(--vp-coral)',
                              color: '#fff',
                              fontSize: 12,
                              fontWeight: 700,
                              cursor: 'pointer'
                            }}
                          >
                            Restaurar a este panel
                          </button>
                        </div>
                      )}
                      {!phaseControls.showVideo && (
                        <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, color: '#94a3b8' }}>
                          <PhoneOff size={32} />
                          <span style={{ fontSize: 14, fontWeight: 600 }}>Llamada finalizada</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Tira de capturas clínicas tomadas durante la videollamada */}
                  {clinicalSnapshots.length > 0 && !context?.isPiP && (
                    <div style={{
                      background: '#fff',
                      borderRadius: 12,
                      border: '1px solid #e2e8f0',
                      padding: '8px 12px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                      flexShrink: 0,
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--vp-coral)', letterSpacing: 0.5 }}>
                          CAPTURAS CLÍNICAS ({clinicalSnapshots.length})
                        </span>
                        <span style={{ fontSize: 10, color: '#94a3b8' }}>Toca para ver</span>
                      </div>
                      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 2 }}>
                        {clinicalSnapshots.map((snap, i) => (
                          <div
                            key={i}
                            onClick={() => setPreviewSnapshot(snap)}
                            style={{
                              position: 'relative', width: 64, height: 44, borderRadius: 6,
                              overflow: 'hidden', border: '1.5px solid var(--vp-coral)', flexShrink: 0,
                              cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.08)'
                            }}
                            title={`Ver captura ${i + 1}`}
                          >
                            <img src={snap} alt={`Captura ${i + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Mobile Active Tab View */}
              {isMobile ? (
                <div style={{ flex: 1, overflow: 'hidden', background: '#fff', margin: 12, borderRadius: 16, border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
                  {activeTab === 'ia' && <WidgetIA {...widgetIAProps} />}
                  {activeTab === 'transcript' && <WidgetTranscript {...widgetTranscriptProps} />}
                  {activeTab === 'informe' && <WidgetInforme {...widgetInformeProps} />}
                  {activeTab === 'receta' && <WidgetReceta {...widgetRecetaProps} />}
                </div>
              ) : (
                /* Desktop & Tablet Widget Area */
                <>
                  <div style={{
                    gridColumn: isTablet ? '1' : ((isVideo && !context?.isPiP) ? '2' : '1'),
                    gridRow: isTablet ? '2' : '1',
                    background: '#fff', borderRadius: 16, border: '1px solid #e2e8f0',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.02)', overflow: 'hidden',
                    minHeight: isTablet ? 300 : undefined,
                    display: 'flex', flexDirection: 'column', height: '100%',
                  }}>
                    <WidgetIA {...widgetIAProps} />
                  </div>
                  <div style={{
                    gridColumn: isTablet ? '2' : ((isVideo && !context?.isPiP) ? '3' : '2'),
                    gridRow: isTablet ? '2' : '1',
                    background: '#fff', borderRadius: 16, border: '1px solid #e2e8f0',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.02)', overflow: 'hidden',
                    minHeight: isTablet ? 300 : undefined,
                    display: 'flex', flexDirection: 'column', height: '100%',
                  }}>
                    <WidgetTranscript {...widgetTranscriptProps} />
                  </div>
                  <div style={{
                    gridColumn: isTablet ? '1 / span 2' : ((isVideo && !context?.isPiP) ? '4' : '3'),
                    gridRow: isTablet ? '3' : '1',
                    background: '#fff', borderRadius: 16, border: '1px solid #e2e8f0',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.02)', overflow: 'hidden',
                    minHeight: isTablet ? 320 : undefined,
                    display: 'flex', flexDirection: 'column', height: '100%',
                  }}>
                    <WidgetInforme {...widgetInformeProps} />
                  </div>
                  <div style={{
                    gridColumn: isTablet ? '1 / span 2' : ((isVideo && !context?.isPiP) ? '2 / span 3' : '1 / span 3'),
                    gridRow: isTablet ? '4' : '2',
                    background: '#fff', borderRadius: isTablet ? 16 : 12, border: '1px solid #e2e8f0',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.02)', overflow: 'hidden',
                    minHeight: isTablet ? 180 : 140,
                  }}>
                    <WidgetReceta {...widgetRecetaProps} />
                  </div>
                </>
              )}
            </div>

          </div>
        </div>
      </div>

      {/* ── MOBILE: BOTTOM ACTION BAR ────────────────────────────────── */}
      {isMobile && (
        <div style={{
          background: '#fff', borderTop: '1px solid #e2e8f0',
          padding: '12px 16px',
          paddingBottom: 'max(12px, env(safe-area-inset-bottom))',
          display: 'flex', gap: 12, flexShrink: 0
        }}>
          {phaseControls.showFinalizarConsulta && (
            <button onClick={handleFinalizarConsulta} style={{ flex: 1, padding: '13px 0', border: '1px solid #fca5a5', background: '#fff', color: '#ef4444', borderRadius: 12, fontSize: 15, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer' }}>
              <PhoneOff size={18} /> Finalizar
            </button>
          )}
          <button onClick={handleGuardarYFinalizar} style={{ flex: 1, padding: '13px 0', background: '#10b981', color: '#fff', border: 'none', borderRadius: 12, fontSize: 15, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer' }}>
            <Save size={18} /> Guardar
          </button>
        </div>
      )}



      {/* ── MODALS ───────────────────────────────────────────────────── */}
      <CreatePrescriptionModal
        isOpen={isPrescriptionModalOpen}
        onClose={() => setIsPrescriptionModalOpen(false)}
        petId={appointment.pet_id}
        appointmentId={appointment.id}
        onSuccess={() => loadPrescriptions()}
      />
      <ViewPrescriptionModal
        isOpen={!!selectedPrescription}
        onClose={() => setSelectedPrescription(null)}
        prescription={selectedPrescription}
      />

      {/* Modal de visualización de captura clínica ampliada */}
      {previewSnapshot && (
        <div
          onClick={() => setPreviewSnapshot(null)}
          style={{
            position: 'fixed', inset: 0, zIndex: 10000,
            background: 'rgba(0,0,0,0.82)', backdropFilter: 'blur(4px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: 20
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              background: '#1e293b', borderRadius: 16, overflow: 'hidden',
              maxWidth: 720, width: '100%', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.6)',
              border: '1px solid rgba(255,255,255,0.15)', display: 'flex', flexDirection: 'column'
            }}
          >
            <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
              <span style={{ color: '#fff', fontSize: 13, fontWeight: 700 }}>Captura Clínica de Consulta</span>
              <button
                onClick={() => setPreviewSnapshot(null)}
                style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', padding: 4 }}
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: 12, background: '#0b0f19', display: 'flex', justifyContent: 'center' }}>
              <img src={previewSnapshot} alt="Captura Clínica" style={{ maxWidth: '100%', maxHeight: '65vh', borderRadius: 8, objectFit: 'contain' }} />
            </div>
            <div style={{ padding: '12px 16px', display: 'flex', justifyContent: 'flex-end', gap: 8, background: '#1e293b' }}>
              <a
                href={previewSnapshot}
                download={`captura-clinica-${appointment.pets?.name || 'mascota'}.jpg`}
                style={{
                  padding: '8px 16px', borderRadius: 8, background: 'var(--vp-coral)', color: '#fff',
                  fontSize: 12, fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6
                }}
              >
                Descargar imagen
              </a>
              <button
                onClick={() => setPreviewSnapshot(null)}
                style={{ padding: '8px 16px', borderRadius: 8, background: 'rgba(255,255,255,0.1)', color: '#fff', border: 'none', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
