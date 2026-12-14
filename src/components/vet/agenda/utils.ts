import type { AppointmentType, AppointmentTypeConfig, AppointmentStatus } from './types'
import { formatDate } from '@/lib/utils/date'
import { getLocalDateString, addDaysToDateString, timeToMinutes } from '@/lib/utils/time'

// ─── Hour range rendered in the time-grid ────────────────────────────────────
export const GRID_START_HOUR = 0   // 00:00
export const GRID_END_HOUR   = 24  // 24:00
export const HOUR_HEIGHT_PX  = 120 // pixels per 60-minute row

// ─── Appointment type visual config ──────────────────────────────────────────
export const APPT_TYPE_CONFIG: Record<AppointmentType, AppointmentTypeConfig> = {
  consultation: {
    label:  'Consulta',
    bg:     'rgba(59, 169, 156, 0.08)',
    accent: '#3ba99c',
    border: '#3ba99c',
  },
  followup: {
    label:  'Seguimiento',
    bg:     'rgba(16, 185, 129, 0.08)',
    accent: '#1D9E75',
    border: '#1D9E75',
  },
  vaccination: {
    label:  'Vacunación',
    bg:     'rgba(16, 185, 129, 0.08)',
    accent: '#1D9E75',
    border: '#1D9E75',
  },
  surgery: {
    label:  'Cirugía',
    bg:     'rgba(239, 68, 68, 0.08)',
    accent: '#dc2626',
    border: '#dc2626',
  },
  checkup: {
    label:  'Control',
    bg:     'rgba(245, 158, 11, 0.09)',
    accent: '#BA7517',
    border: '#BA7517',
  },
  inmediata: {
    label:  'Urgencia',
    bg:     'rgba(239, 68, 68, 0.12)',
    accent: '#dc2626',
    border: '#dc2626',
  },
}

// ─── Status badge config ──────────────────────────────────────────────────────
export const STATUS_CONFIG: Record<AppointmentStatus, { label: string; bg: string; color: string }> = {
  pending:   { label: 'Pendiente',  bg: 'var(--vp-warning)',     color: 'var(--vp-warning-fg)' },
  confirmed: { label: 'Confirmada', bg: 'var(--vp-success)',     color: 'var(--vp-success-fg)' },
  cancelled: { label: 'Cancelada',  bg: 'var(--vp-danger)',      color: 'var(--vp-danger-fg)'  },
  completed: { label: 'Completada', bg: 'var(--vp-surface)',     color: 'var(--vp-muted)'      },
  expired:   { label: 'Inasistida', bg: 'var(--vp-surface)',     color: 'var(--vp-muted)'      },
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Converts "HH:MM" → fractional hours since midnight, e.g. "09:30" → 9.5 */
export function timeToDecimalHours(time: string | null | undefined): number {
  if (!time || typeof time !== 'string') return 0
  return timeToMinutes(time) / 60
}

/** Returns the pixel offset from GRID_START_HOUR for a given "HH:MM" time */
export function timeToTopPx(time: string | null | undefined): number {
  const hours = timeToDecimalHours(time)
  return Math.max(0, (hours - GRID_START_HOUR) * HOUR_HEIGHT_PX)
}

/** Returns the pixel height for a duration in minutes */
export function durationToPx(minutes: number): number {
  return (minutes / 60) * HOUR_HEIGHT_PX
}

/** Formats a date string "YYYY-MM-DD" to a human-readable Spanish string */
export function formatDateEs(dateStr: string, options?: Intl.DateTimeFormatOptions): string {
  if (options) {
    return formatDate(dateStr, { customOptions: options })
  }
  return formatDate(dateStr, 'full')
}

/** Advance/retreat a "YYYY-MM-DD" string by N days */
export function shiftDate(dateStr: string, days: number): string {
  return addDaysToDateString(dateStr, days)
}

/** Returns today as "YYYY-MM-DD" in clinic time (Europe/Madrid) */
export function todayIso(): string {
  return getLocalDateString(new Date(), 'Europe/Madrid')
}

/** Generates the array of hour labels from GRID_START_HOUR to GRID_END_HOUR */
export function gridHours(): number[] {
  const hours: number[] = []
  for (let h = GRID_START_HOUR; h <= GRID_END_HOUR; h++) hours.push(h)
  return hours
}

/** Formats a number like 9 → "09:00", 13 → "13:00" */
export function hourLabel(h: number): string {
  return `${String(h).padStart(2, '0')}:00`
}

/** Returns the 7-day range starting from a "YYYY-MM-DD" date */
export function weekRange(startDate: string): string[] {
  return Array.from({ length: 7 }, (_, i) => shiftDate(startDate, i))
}

const SPECIES_EMOJI: Record<string, string> = {
  dog: '🐶', cat: '🐱', bird: '🐦', rabbit: '🐰', other: '🐾',
}
export function speciesEmoji(species: string): string {
  return SPECIES_EMOJI[species] ?? '🐾'
}
