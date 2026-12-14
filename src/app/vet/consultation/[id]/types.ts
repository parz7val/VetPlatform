import type React from 'react'
import type { useVideoCall } from '@/contexts/VideoCallContext'
import type { Appointment, Pet, Profile, Prescription } from '@/types'
import type {
  ConsultationDraft,
  DraftMedication,
  DraftVaccine,
} from '@/lib/consultation-draft/contract'

export type WorkspaceAppointment = Appointment & {
  pets: Pick<Pet, 'id' | 'name' | 'species' | 'breed' | 'weight' | 'photo_url'> | null
  profiles: Pick<Profile, 'id' | 'full_name' | 'email' | 'avatar_url'> | null
}

export interface WorkspaceProps {
  appointment: WorkspaceAppointment
  dateLabel: string
  vetId: string
  vetName: string
}

export type TabId = 'ia' | 'transcript' | 'informe' | 'receta'

export type SpeechState = 'listening' | 'paused' | 'denied' | 'error' | 'unsupported'

export interface StatusBadgeProps {
  callError: string | null
  compact?: boolean
}

export interface WidgetIAProps {
  isMobile: boolean
  speechState: SpeechState
  pauseSpeech: () => void
  resumeSpeech: () => void
  wrapUpPhase: boolean
  wrapUpDictating: boolean
  onToggleWrapUpDictation: () => void
}

export interface SpeechEntry {
  id: string
  timestamp: string
  speaker: 'vet' | 'owner'
  text: string
  interim?: boolean
}

export interface WidgetTranscriptProps {
  isMobile: boolean
  speechEntries: SpeechEntry[]
  clearSpeech: () => void
  transcriptScrollRef: React.RefObject<HTMLDivElement | null>
  canInvertSpeakers: boolean
  onInvertSpeakers: () => void
  inverting: boolean
  invertError: string | null
  invertWarning: string | null
}

export type DraftStatus =
  | 'idle'
  | 'loading'
  | 'generating'
  | 'streaming'
  | 'ready'
  | 'error'
  | 'consumed'

export interface WidgetInformeProps {
  isMobile: boolean
  draft: ConsultationDraft | null
  draftStatus: DraftStatus
  draftError: string | null
  draftWarning: string | null
  onGenerate: () => void
  onFieldChange: <K extends keyof ConsultationDraft>(field: K, value: ConsultationDraft[K]) => void
  onMedChange: (index: number, field: keyof DraftMedication, value: string) => void
  onAddMed: () => void
  onRemoveMed: (index: number) => void
  onVaccineChange: (index: number, field: keyof DraftVaccine, value: string) => void
  onAddVaccine: () => void
  onRemoveVaccine: (index: number) => void
  onConfirm: () => void
  confirming: boolean
  confirmError: string | null
  savedRecordId: string | null
  inverting: boolean
}

export interface WidgetRecetaProps {
  isMobile: boolean
  prescriptions: Prescription[]
  prescriptionError: string | null
  loadPrescriptions: () => void
  onOpenCreate: () => void
  onSelectPrescription: (p: Prescription) => void
}

export interface PreparationLobbyProps {
  isMobile: boolean
  appointment: WorkspaceAppointment
  context: ReturnType<typeof useVideoCall>
  dateLabel: string
  isVideo: boolean
  onCancel: () => void
  onEnterReview?: () => void
}
