import type { AgendaAppointment } from '@/components/vet/agenda/types'
import { getLocalDateString, getLocalTimeString } from '@/lib/utils/time'

export interface RawAppointmentRow {
  id: string
  appointment_date: string
  appointment_time: string
  duration: number | null
  reason: string
  status: string
  appointment_type: string | null
  is_virtual: boolean | null
  created_at?: string | null
  /** Canonical modality field ('presencial' | 'videollamada'); prefer this over is_virtual for video gating. */
  modality: string | null
  pet_id: string
  pets: { name: string; species: string; photo_url?: string | null } | null
  profiles: { id: string; full_name: string; email: string; avatar_url: string | null } | null
}

/**
 * Maps a raw database appointment row to a strict client AgendaAppointment model.
 * Enforces correct mappings at the boundary (e.g. mapping DB appointment_type values).
 */
export function mapAppointmentToAgenda(r: RawAppointmentRow): AgendaAppointment {
  // Map 'inmediata' to 'inmediata', and default 'programada' or other values to 'consultation'
  const apptType = r.appointment_type === 'inmediata' ? 'inmediata' : 'consultation'

  let apptDate = r.appointment_date
  let startTime = (r.appointment_time || '00:00').slice(0, 5)
  if (r.appointment_type === 'inmediata' && (!apptDate || apptDate <= '2000-01-01')) {
    if (r.created_at) {
      const createdDate = new Date(r.created_at)
      if (!isNaN(createdDate.getTime())) {
        apptDate = getLocalDateString(createdDate, 'Europe/Madrid')
        if (startTime === '00:00') {
          startTime = getLocalTimeString(createdDate, 'Europe/Madrid')
        }
      }
    }
  }

  return {
    id:               r.id,
    petName:          r.pets?.name ?? 'Mascota',
    ownerId:          r.profiles?.id,
    ownerName:        r.profiles?.full_name ?? 'Tutor',
    ownerEmail:       r.profiles?.email,
    ownerAvatarUrl:   r.profiles?.avatar_url,
    petSpecies:       r.pets?.species ?? 'other',
    petPhotoUrl:      r.pets?.photo_url,
    date:             apptDate,
    startTime:        startTime,
    durationMinutes:  r.duration ?? 30,
    reason:           r.reason,
    status:           r.status as AgendaAppointment['status'],
    appointmentType:  apptType,
    isVirtual:        r.is_virtual ?? false,
    modality:         r.modality,
    petId:            r.pet_id,
  }
}
