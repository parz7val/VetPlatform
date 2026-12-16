'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { emptyDraft, type ConsultationDraft, type DraftMedication, type DraftVaccine } from '@/lib/consultation-draft/contract'
import { draftToInformesPayload } from '@/lib/consultation-draft/mapper'
import { getLocalDateString } from '@/lib/utils/time'
import type { DraftStatus, SpeechEntry, WorkspaceAppointment } from '../types'
import { combineDraftWarnings, consumeDraftStream } from './draftStream'

const AUTO_STREAM_SILENCE_MS = 8000
const AUTO_STREAM_MIN_INTERVAL_MS = 45000

interface UseConsultationDraftOptions {
  appointment: WorkspaceAppointment
  isOpen: boolean
  sttEnabled: boolean
  speechEntries: SpeechEntry[]
}

/**
 * Manages lifecycle, SSE streaming, debounced autosave, crash-recovery hydration,
 * and final medical-record confirmation for the consultation AI draft.
 */
export function useConsultationDraft({
  appointment,
  isOpen,
  sttEnabled,
  speechEntries,
}: UseConsultationDraftOptions) {
  const [draft, setDraft] = useState<ConsultationDraft | null>(null)
  const [draftStatus, setDraftStatus] = useState<DraftStatus>('idle')
  const [draftError, setDraftError] = useState<string | null>(null)
  const [draftWarning, setDraftWarning] = useState<string | null>(null)
  const [draftDirty, setDraftDirty] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [confirmError, setConfirmError] = useState<string | null>(null)
  const [savedRecordId, setSavedRecordId] = useState<string | null>(null)
  const [streamingDraft, setStreamingDraft] = useState<Partial<ConsultationDraft> | null>(null)

  const draftUrl = `/api/consultations/${appointment.id}/draft`
  const streamUrl = `${draftUrl}/stream`

  const draftRef = useRef<ConsultationDraft | null>(null)
  useEffect(() => { draftRef.current = draft }, [draft])
  const draftDirtyRef = useRef(false)
  useEffect(() => { draftDirtyRef.current = draftDirty }, [draftDirty])
  const draftStatusRef = useRef<DraftStatus>('idle')
  useEffect(() => { draftStatusRef.current = draftStatus }, [draftStatus])

  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const activeStreamAbortRef = useRef<AbortController | null>(null)
  const autoStreamTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastStreamStartedAtRef = useRef(0)

  useEffect(() => {
    if (!isOpen) return
    let cancelled = false
    setDraftStatus('loading')
    fetch(draftUrl)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return
        if (data?.draft) {
          setDraft(data.draft as ConsultationDraft)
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
  }, [isOpen, draftUrl])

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

  const scheduleAutosave = useCallback((next: ConsultationDraft) => {
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current)
    autosaveTimerRef.current = setTimeout(() => flushDraftNow(next), 2000)
  }, [flushDraftNow])

  useEffect(() => {
    const handler = () => { if (draftRef.current) flushDraftNow(draftRef.current) }
    window.addEventListener('pagehide', handler)
    return () => {
      window.removeEventListener('pagehide', handler)
      if (draftRef.current) {
        flushDraftNow(draftRef.current)
      } else if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current)
      }
    }
  }, [flushDraftNow])

  const generateDraft = useCallback(async () => {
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

  const regenerateDraft = useCallback(() => {
    if (draftDirty && !window.confirm('Hay cambios sin guardar en el borrador. ¿Regenerar de todos modos? Se perderán las ediciones.')) {
      return
    }
    generateDraft()
  }, [draftDirty, generateDraft])

  const startStream = useCallback(async (): Promise<void> => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const isRetry = attempt === 1
      if (draftDirtyRef.current) return
      if (activeStreamAbortRef.current) activeStreamAbortRef.current.abort()
      const controller = new AbortController()
      activeStreamAbortRef.current = controller

      setDraftStatus(draftRef.current !== null ? 'streaming' : 'generating')
      if (!isRetry) setDraftError(null)

      try {
        await consumeDraftStream(streamUrl, speechEntries, {
          signal: controller.signal,
          isDirty: () => draftDirtyRef.current,
          onDelta: (partial) => setStreamingDraft(partial),
          onDirtyAbort: () => {
            setStreamingDraft(null)
            setDraftStatus('ready')
            controller.abort()
          },
          onDone: (nextDraft, warning) => {
            setDraft(nextDraft)
            setDraftStatus('ready')
            setStreamingDraft(null)
            setDraftDirty(false)
            setDraftWarning(warning)
          },
        })
        return
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return
        if (!isRetry) {
          setStreamingDraft(null)
          continue
        }
        console.error('[ConsultationWorkspace] draft stream failed:', e)
        setDraftError(e instanceof Error ? e.message : 'Error al generar el borrador')
        setDraftStatus('error')
        setStreamingDraft(null)
      }
    }
  }, [streamUrl, speechEntries])

  const finalizedSpeechEntries = speechEntries.filter((e) => !e.interim)
  const finalizedSignature = finalizedSpeechEntries.map((e) => e.id).join(',')

  useEffect(() => {
    if (!sttEnabled || finalizedSpeechEntries.length === 0) return

    if (autoStreamTimerRef.current) clearTimeout(autoStreamTimerRef.current)
    autoStreamTimerRef.current = setTimeout(() => {
      autoStreamTimerRef.current = null
      const now = Date.now()
      if (now - lastStreamStartedAtRef.current < AUTO_STREAM_MIN_INTERVAL_MS) return
      if (draftDirtyRef.current) return
      if (draftStatusRef.current === 'consumed') return
      if (draftStatusRef.current === 'generating' || draftStatusRef.current === 'streaming') return
      if (autosaveTimerRef.current != null) return
      lastStreamStartedAtRef.current = now
      startStream()
    }, AUTO_STREAM_SILENCE_MS)

    return () => {
      if (autoStreamTimerRef.current) { clearTimeout(autoStreamTimerRef.current); autoStreamTimerRef.current = null }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finalizedSignature, sttEnabled])

  useEffect(() => {
    return () => {
      if (autoStreamTimerRef.current) clearTimeout(autoStreamTimerRef.current)
      if (activeStreamAbortRef.current) activeStreamAbortRef.current.abort()
    }
  }, [])

  const applyDraftMutation = useCallback((mutator: (base: ConsultationDraft) => ConsultationDraft) => {
    setDraft((prev) => {
      const next = mutator(prev ?? emptyDraft())
      scheduleAutosave(next)
      return next
    })
    setDraftDirty(true)
  }, [scheduleAutosave])

  const updateDraftField = useCallback(<K extends keyof ConsultationDraft>(field: K, value: ConsultationDraft[K]) => {
    applyDraftMutation((base) => ({ ...base, [field]: value }))
  }, [applyDraftMutation])

  const updateMed = useCallback((index: number, field: keyof DraftMedication, value: string) => {
    applyDraftMutation((base) => ({
      ...base,
      medications: base.medications.map((m, i) => (i === index ? { ...m, [field]: value } : m)),
    }))
  }, [applyDraftMutation])

  const addMed = useCallback(() => {
    applyDraftMutation((base) => ({
      ...base,
      medications: [...base.medications, { name: '', dose: '', route: '', frequency: '', duration: '' }],
    }))
  }, [applyDraftMutation])

  const removeMed = useCallback((index: number) => {
    applyDraftMutation((base) => ({
      ...base,
      medications: base.medications.filter((_, i) => i !== index),
    }))
  }, [applyDraftMutation])

  const updateVaccine = useCallback((index: number, field: keyof DraftVaccine, value: string) => {
    applyDraftMutation((base) => ({
      ...base,
      vaccines: base.vaccines.map((v, i) => (i === index ? { ...v, [field]: value } : v)),
    }))
  }, [applyDraftMutation])

  const addVaccine = useCallback(() => {
    applyDraftMutation((base) => ({
      ...base,
      vaccines: [...base.vaccines, { name: '', lot: '', next_date: '', expiration_date: '', dose_type: '' }],
    }))
  }, [applyDraftMutation])

  const removeVaccine = useCallback((index: number) => {
    applyDraftMutation((base) => ({
      ...base,
      vaccines: base.vaccines.filter((_, i) => i !== index),
    }))
  }, [applyDraftMutation])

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

  const displayDraft = streamingDraft ? ({ ...draft, ...streamingDraft } as ConsultationDraft) : draft

  return {
    displayDraft,
    draftStatus,
    draftError,
    draftWarning,
    confirming,
    confirmError,
    savedRecordId,
    draftRef,
    flushDraftNow,
    regenerateDraft,
    updateDraftField,
    updateMed,
    addMed,
    removeMed,
    updateVaccine,
    addVaccine,
    removeVaccine,
    confirmDraft,
  }
}
