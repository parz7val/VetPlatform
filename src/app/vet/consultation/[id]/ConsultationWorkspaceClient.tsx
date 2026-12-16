'use client'

import React, { useEffect, useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useVideoCall } from '@/contexts/VideoCallContext'
import { PhoneOff, Save } from 'lucide-react'

import CreatePrescriptionModal from '@/components/prescriptions/CreatePrescriptionModal'
import ViewPrescriptionModal from '@/components/prescriptions/ViewPrescriptionModal'
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition'
import { getPhaseControls, type SessionPhase } from '@/lib/consultation-workspace/session-phase'
import type { AppointmentModality, AppointmentType } from '@/types/appointment-flow'

import type {
  WorkspaceProps,
  TabId,
  SpeechState,
  WidgetIAProps,
  WidgetTranscriptProps,
  WidgetInformeProps,
  WidgetRecetaProps,
} from './types'
import { ConsultationWidgetsGrid } from './components/ConsultationWidgetsGrid'
import { PreparationLobby } from './components/PreparationLobby'
import { WorkspaceHeader } from './components/WorkspaceHeader'
import { PatientInfoBanner } from './components/PatientInfoBanner'
import { VideoSentinelPanel } from './components/VideoSentinelPanel'
import { useConnectionPing } from './hooks/useConnectionPing'
import { useConsultationDraft } from './hooks/useConsultationDraft'
import { useConsultationPrescriptions } from './hooks/useConsultationPrescriptions'

export default function ConsultationWorkspaceClient({ appointment, dateLabel }: WorkspaceProps) {
  const router = useRouter()
  const context = useVideoCall()
  const ping = useConnectionPing(context?.tokenData)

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
  const {
    isPrescriptionModalOpen,
    setIsPrescriptionModalOpen,
    selectedPrescription,
    setSelectedPrescription,
    prescriptions,
    prescriptionError,
    loadPrescriptions,
  } = useConsultationPrescriptions(appointment.id, appointment.pet_id)

  // ── Workspace session phase ──────────────────────────────────────────
  const isTerminalAppointment = ['completed', 'cancelled', 'expired'].includes(appointment.status)
  const [sessionPhase, setSessionPhase] = useState<SessionPhase>(isTerminalAppointment ? 'wrap-up' : 'in-call')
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

  const toggleWrapUpDictation = useCallback(() => {
    setWrapUpDictation((prev) => !prev)
  }, [])

  const transcriptScrollRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const el = transcriptScrollRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [speechEntries])

  // ── Clinical snapshots ───────────────────────────────────────────────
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

  // ── AI Report Draft Hook ─────────────────────────────────────────────
  const {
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
  } = useConsultationDraft({
    appointment,
    isOpen: !!context?.isOpen,
    sttEnabled: phaseControls.sttEnabled,
    speechEntries,
  })

  // ── Timer ────────────────────────────────────────────────────────────
  const [timer, setTimer] = useState(0)
  useEffect(() => {
    if (!context?.isOpen) return
    const interval = setInterval(() => setTimer(t => t + 1), 1000)
    return () => clearInterval(interval)
  }, [context?.isOpen])

  // ── Handlers ─────────────────────────────────────────────────────────
  const handleFinalizarConsulta = async () => {
    setSessionPhase('wrap-up')
    if (context) await context.closeCall()
  }

  const handleGuardarYFinalizar = async () => {
    setSessionPhase('wrap-up')
    if (context) await context.closeCall()
    if (draftRef.current) flushDraftNow(draftRef.current)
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
  const desktopGridCols = (isVideo && !context?.isPiP)
    ? 'minmax(280px, 1.2fr) minmax(180px, 0.75fr) minmax(240px, 1fr) minmax(300px, 1.35fr)'
    : 'minmax(200px, 0.75fr) minmax(260px, 1fr) minmax(340px, 1.4fr)'
  const desktopGridRows = 'minmax(480px, 1fr) auto'
  const tabletGridCols = '1fr 1fr'
  const tabletGridRows = isVideo ? 'auto auto auto auto' : 'auto auto auto'

  const widgetIAProps: WidgetIAProps = {
    isMobile,
    speechState: speechState as SpeechState,
    pauseSpeech,
    resumeSpeech,
    wrapUpPhase: sessionPhase === 'wrap-up',
    wrapUpDictating: wrapUpDictation,
    onToggleWrapUpDictation: toggleWrapUpDictation,
  }
  const widgetTranscriptProps: WidgetTranscriptProps = {
    isMobile,
    speechEntries,
    clearSpeech,
    transcriptScrollRef,
    canInvertSpeakers: !isVideo && diarizationActive,
    onInvertSpeakers: invertSpeakers,
    inverting,
    invertError,
    invertWarning,
  }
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#f8fafc', overflow: 'hidden' }}>
      <WorkspaceHeader
        appointment={appointment}
        isMobile={isMobile}
        isTablet={isTablet}
        timer={timer}
        ping={ping}
        callError={context?.callError ?? null}
        isPiP={!!context?.isPiP}
        onTogglePiP={() => context?.setPiP(!context.isPiP)}
        showFinalizarConsulta={phaseControls.showFinalizarConsulta}
        onFinalizarConsulta={handleFinalizarConsulta}
        onGuardarYFinalizar={handleGuardarYFinalizar}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        prescriptionsCount={prescriptions.length}
        showMobileMenu={showMobileMenu}
        onToggleMobileMenu={() => setShowMobileMenu(prev => !prev)}
        mobileMenuRef={mobileMenuRef}
      />

      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <div style={{ flex: 1, overflowY: isMobile ? 'hidden' : 'auto', padding: isMobile ? 0 : (isTablet ? 16 : 24), display: 'flex', flexDirection: 'column' }}>
          <div style={{ maxWidth: 1600, width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: isMobile ? 0 : 20, flex: 1, height: isMobile ? '100%' : 'auto' }}>
            {!isMobile && <PatientInfoBanner appointment={appointment} isTablet={isTablet} />}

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
              {isVideo && (
                <VideoSentinelPanel
                  appointmentId={appointment.id}
                  petName={appointment.pets?.name}
                  isMobile={isMobile}
                  isTablet={isTablet}
                  isPiP={!!context?.isPiP}
                  showVideo={phaseControls.showVideo}
                  onRestorePiP={() => context?.setPiP(false)}
                  clinicalSnapshots={clinicalSnapshots}
                  previewSnapshot={previewSnapshot}
                  onSelectPreview={setPreviewSnapshot}
                />
              )}

              <ConsultationWidgetsGrid
                isMobile={isMobile}
                isTablet={isTablet}
                showVideoColumn={Boolean(isVideo && !context?.isPiP)}
                activeTab={activeTab}
                widgetIAProps={widgetIAProps}
                widgetTranscriptProps={widgetTranscriptProps}
                widgetInformeProps={widgetInformeProps}
                widgetRecetaProps={widgetRecetaProps}
              />
            </div>
          </div>
        </div>
      </div>

      {isMobile && (
        <div style={{ background: '#fff', borderTop: '1px solid #e2e8f0', padding: '12px 16px', paddingBottom: 'max(12px, env(safe-area-inset-bottom))', display: 'flex', gap: 12, flexShrink: 0 }}>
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
    </div>
  )
}
