// ─── Agenda Module — Shared Types ────────────────────────────────────────────

export type AppointmentStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'expired'
export type AppointmentType   = 'consultation' | 'surgery' | 'followup' | 'vaccination' | 'checkup' | 'inmediata'
export type AgendaView        = 'day' | 'week' | 'month'
export type DetailTab         = 'historial' | 'documentos' | 'notas'

/** A single appointment slot rendered inside the time-grid */
export interface AgendaAppointment {
  id: string
  petName: string
  ownerId?: string
  ownerName: string
  ownerEmail?: string
  ownerAvatarUrl?: string | null
  petSpecies: string
  petPhotoUrl?: string | null
  date: string            // ISO "YYYY-MM-DD"
  startTime: string       // "HH:MM" (24h)
  durationMinutes: number
  reason: string
  status: AppointmentStatus
  appointmentType: AppointmentType
  isVirtual: boolean
  /** Canonical modality field ('presencial' | 'videollamada'); prefer this over isVirtual for video gating. */
  modality: string | null
  petId: string
}

/** Quick patient data rendered in the detail panel */
export interface PatientDetail {
  id: string
  name: string
  ownerId?: string
  ownerName: string
  ownerEmail?: string
  ownerAvatarUrl?: string | null
  species: string
  photoUrl?: string | null
  status: AppointmentStatus
  appointmentType: AppointmentType
  startTime: string
  durationMinutes: number
  isVirtual: boolean
  /** Canonical modality field ('presencial' | 'videollamada'); prefer this over isVirtual for video gating. */
  modality: string | null
  reason: string
  insurance?: string | null
  /** Past records count for the detail header */
  recordsCount?: number
  appointmentId: string
  date?: string
}

/** Config for the color accent of each appointment type on the time-grid */
export interface AppointmentTypeConfig {
  label: string
  /** Pastel bg for the block */
  bg: string
  /** Accent text / border color */
  accent: string
  /** Thick left-border color */
  border: string
}

/** Parsed query params consumed by AgendaHome */
export interface AgendaSearchParams {
  view?: AgendaView
  date?: string   // "YYYY-MM-DD" — initialises the visible day
  tab?: DetailTab
}
