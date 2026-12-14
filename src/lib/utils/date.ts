/**
 * date.ts
 * Utilidad Pura y Centralizada para Manejo y Formateo de Fechas en VetPlatform Platform.
 * 
 * Resuelve:
 * 1. Desfase UTC (Wall-Clock): Inyecta T12:00:00 automáticamente en cadenas YYYY-MM-DD para evitar saltos de día.
 * 2. Unifica toLocaleDateString disperso en más de 96 archivos bajo una única API tipada.
 * 3. Centraliza timeAgo() para chats, notificaciones y actividad reciente.
 */

import { convertWallClockToUTC } from './time'

export type DatePreset = 'short' | 'medium' | 'long' | 'full' | 'month-year'

export interface FormatDateOptions {
  preset?: DatePreset
  locale?: string
  timeZone?: string
  customOptions?: Intl.DateTimeFormatOptions
}

export interface DateTimeFormatOptions {
  locale?: string
  timeZone?: string
}

const PRESET_CONFIGS: Record<DatePreset, Intl.DateTimeFormatOptions> = {
  short: { day: '2-digit', month: '2-digit', year: 'numeric' },
  medium: { day: 'numeric', month: 'short', year: 'numeric' },
  long: { day: 'numeric', month: 'long', year: 'numeric' },
  full: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
  'month-year': { month: 'long', year: 'numeric' },
}

const FORMATTER_CACHE = new Map<string, Intl.DateTimeFormat>()

function getCachedDateTimeFormat(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(options)}`
  let fmt = FORMATTER_CACHE.get(key)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locale, options)
    FORMATTER_CACHE.set(key, fmt)
  }
  return fmt
}

/**
 * Normaliza cualquier entrada (Date, timestamp numérico o string) a un objeto Date válido,
 * corrigiendo el desfase horario en strings de solo fecha (YYYY-MM-DD -> YYYY-MM-DDT12:00:00).
 * Retorna siempre una instancia clonada inmutable o null si es inválida.
 */
export function parseSafeDate(input: string | number | Date | null | undefined): Date | null {
  if (input === null || input === undefined || input === '') return null

  if (input instanceof Date) {
    return isNaN(input.getTime()) ? null : new Date(input.getTime())
  }

  if (typeof input === 'number') {
    const d = new Date(input)
    return isNaN(d.getTime()) ? null : d
  }

  if (typeof input === 'string') {
    const trimmed = input.trim()
    if (!trimmed) return null

    // Si es una fecha pura YYYY-MM-DD (longitud 10), forzamos mediodía para evitar
    // que el timezone local reste horas y salte al día anterior
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const [y, m, d] = trimmed.split('-').map(Number)
      const dateObj = new Date(y, m - 1, d, 12, 0, 0)
      // Validación estricta de coherencia de calendario (rechaza días inexistentes como 2026-02-31)
      if (
        isNaN(dateObj.getTime()) ||
        dateObj.getFullYear() !== y ||
        dateObj.getMonth() !== m - 1 ||
        dateObj.getDate() !== d
      ) {
        return null
      }
      return dateObj
    }

    const d = new Date(trimmed)
    return isNaN(d.getTime()) ? null : d
  }

  return null
}

/**
 * Formatea una fecha a string según preset o configuración personalizada.
 * Fallback a string vacío si la fecha es inválida o nula.
 */
export function formatDate(
  input: string | number | Date | null | undefined,
  optionsOrPreset: DatePreset | FormatDateOptions = 'medium',
  fallback: string = ''
): string {
  const d = parseSafeDate(input)
  if (!d) return fallback

  let preset: DatePreset = 'medium'
  let locale = 'es-ES'
  let timeZone: string | undefined = undefined
  let customOptions: Intl.DateTimeFormatOptions | undefined = undefined

  if (typeof optionsOrPreset === 'string') {
    preset = optionsOrPreset
  } else if (optionsOrPreset && typeof optionsOrPreset === 'object') {
    if (optionsOrPreset.preset) preset = optionsOrPreset.preset
    if (optionsOrPreset.locale) locale = optionsOrPreset.locale
    if (optionsOrPreset.timeZone) timeZone = optionsOrPreset.timeZone
    if (optionsOrPreset.customOptions) customOptions = optionsOrPreset.customOptions
  }

  const baseOptions = customOptions || PRESET_CONFIGS[preset] || PRESET_CONFIGS.medium
  const finalOptions: Intl.DateTimeFormatOptions = {
    ...baseOptions,
    ...(timeZone ? { timeZone } : {}),
  }

  try {
    return getCachedDateTimeFormat(locale, finalOptions).format(d)
  } catch {
    return fallback
  }
}

/**
 * Formatea fecha y hora completa (ej. '16 sept 2026, 14:30').
 * Admite configuración de locale y timeZone.
 */
export function formatDateTime(
  input: string | number | Date | null | undefined,
  localeOrOptions: string | DateTimeFormatOptions = 'es-ES',
  fallback: string = ''
): string {
  const d = parseSafeDate(input)
  if (!d) return fallback

  const locale = typeof localeOrOptions === 'string' ? localeOrOptions : (localeOrOptions?.locale || 'es-ES')
  const timeZone = typeof localeOrOptions === 'object' ? localeOrOptions?.timeZone : undefined

  try {
    return getCachedDateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      ...(timeZone ? { timeZone } : {}),
    }).format(d)
  } catch {
    return fallback
  }
}

/**
 * Formatea solo la hora (ej. '14:30').
 * Admite configuración de locale y timeZone.
 */
export function formatTime(
  input: string | number | Date | null | undefined,
  localeOrOptions: string | DateTimeFormatOptions = 'es-ES',
  fallback: string = ''
): string {
  const d = parseSafeDate(input)
  if (!d) return fallback

  const locale = typeof localeOrOptions === 'string' ? localeOrOptions : (localeOrOptions?.locale || 'es-ES')
  const timeZone = typeof localeOrOptions === 'object' ? localeOrOptions?.timeZone : undefined

  try {
    return getCachedDateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      ...(timeZone ? { timeZone } : {}),
    }).format(d)
  } catch {
    return fallback
  }
}

/**
 * Retorna el tiempo relativo transcurrido (ej. 'ahora', '5m', '2h', '3d').
 * Con margen de gracia para reloj de red y concordancia gramatical singular/plural.
 */
export function timeAgo(
  input: string | number | Date | null | undefined,
  options: { compact?: boolean; locale?: string } = {}
): string {
  const d = parseSafeDate(input)
  if (!d) return ''

  const now = Date.now()
  const diffSec = Math.floor((now - d.getTime()) / 1000)
  const compact = options.compact !== false // default true: '5m', '2h', '3d'
  const locale = options.locale || 'es-ES'

  // Margen de gracia por micro-desfase de reloj de red (-15 segundos)
  if (diffSec < -15) {
    return 'en el futuro'
  }

  if (diffSec < 60) {
    return 'ahora'
  }

  if (diffSec < 3600) {
    const mins = Math.floor(diffSec / 60)
    return compact ? `${mins}m` : `hace ${mins} min`
  }

  if (diffSec < 86400) {
    const hours = Math.floor(diffSec / 3600)
    return compact ? `${hours}h` : `hace ${hours} h`
  }

  if (diffSec < 604800) {
    const days = Math.floor(diffSec / 86400)
    return compact
      ? `${days}d`
      : (days === 1 ? 'hace 1 día' : `hace ${days} días`)
  }

  // Si pasaron más de 7 días, retorna la fecha corta
  return formatDate(d, { preset: 'medium', locale })
}

export interface FormatAppointmentSlotOptions {
  modality?: 'presencial' | 'videollamada' | string | null
  userTimeZone?: string
  clinicTimeZone?: string
  clinicLabel?: string
}

/**
 * Formatea la hora de una cita de manera contextual:
 * - Citas presenciales: siempre fijas en la hora de la clínica (default 'Europe/Madrid').
 * - Videoconsultas: si el huso del usuario difiere del de la clínica, muestra hora dual (ej. "10:30 (Tu hora) · 11:30 (Hora clínica)").
 */
export function formatAppointmentSlot(
  appointmentDate: string | null | undefined,
  appointmentTime: string | null | undefined,
  options: FormatAppointmentSlotOptions = {}
): string {
  if (!appointmentTime) return ''
  const parts = appointmentTime.split(':')
  if (parts.length < 2) return appointmentTime
  const cleanTime = `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}`

  const modality = options.modality || 'presencial'
  const clinicTz = options.clinicTimeZone || 'Europe/Madrid'
  const clinicLabel = options.clinicLabel || 'Hora clínica'

  // Presencial: se ancla siempre a la hora física de la clínica
  if (modality === 'presencial') {
    return cleanTime
  }

  // Videoconsulta: verificar si el huso del usuario difiere del de la clínica
  const userTz = options.userTimeZone || clinicTz

  if (!userTz || userTz === clinicTz || !appointmentDate) {
    return cleanTime
  }

  const slotUtc = convertWallClockToUTC(appointmentDate, cleanTime, clinicTz)
  if (!slotUtc) return cleanTime

  const userTime = formatTime(slotUtc, { timeZone: userTz })
  if (!userTime || userTime === cleanTime) {
    return cleanTime
  }

  return `${userTime} (Tu hora) · ${cleanTime} (${clinicLabel})`
}
