/**
 * Conversión pura y segura de formato de hora 'HH:MM' (24h o 12h AM/PM) a minutos desde las 00:00.
 * Retorna 0 en caso de valor nulo, inválido o mal formateado.
 */
export function timeToMinutes(t: string | null | undefined): number {
  if (!t || typeof t !== 'string' || !t.includes(':')) return 0
  const isPM = /\bpm\b/i.test(t)
  const isAM = /\bam\b/i.test(t)
  const [hStr, mStr] = t.split(':')
  let h = parseInt(hStr, 10)
  const m = parseInt(mStr, 10)
  if (isNaN(h)) h = 0
  const safeM = isNaN(m) ? 0 : Math.min(Math.max(m, 0), 59)
  if (isPM && h < 12) h += 12
  if (isAM && h === 12) h = 0
  const safeH = Math.min(Math.max(h, 0), 23)
  return safeH * 60 + safeM
}

/**
 * Retorna la fecha en formato 'YYYY-MM-DD' respetando el huso horario especificado o local (Wall-Clock),
 * previniendo desvíos provocados por toISOString() en servidores cloud UTC.
 * Retorna cadena vacía si la fecha es inválida o nula.
 */
export function getLocalDateString(d: Date = new Date(), timeZone?: string): string {
  if (!d || !(d instanceof Date) || isNaN(d.getTime())) return ''
  if (timeZone) {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(d)
    } catch {
      // Fallback si la zona horaria es inválida
    }
  }
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Retorna la hora en formato 'HH:MM' (24h) respetando el huso horario especificado o local (Wall-Clock).
 * Retorna cadena vacía si la fecha es inválida o nula.
 */
export function getLocalTimeString(d: Date = new Date(), timeZone?: string): string {
  if (!d || !(d instanceof Date) || isNaN(d.getTime())) return ''
  if (timeZone) {
    try {
      return new Intl.DateTimeFormat('en-GB', {
        timeZone,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(d)
    } catch {
      // Fallback si la zona horaria es inválida
    }
  }
  const hours = String(d.getHours()).padStart(2, '0')
  const minutes = String(d.getMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}

/**
 * Compara una cita (appointment_date 'YYYY-MM-DD' y appointment_time 'HH:MM')
 * contra el momento actual en la zona horaria del sistema/clínica (default: 'Europe/Madrid').
 * Asegura padding de 2 dígitos en horas ('9:00' -> '09:00') para comparaciones lexicográficas fiables.
 * Retorna:
 *  - 'past': si la cita ya ocurrió o si los datos son inválidos
 *  - 'future': si la cita ocurrirá más tarde hoy o en días posteriores
 */
export function isAppointmentPastOrFuture(
  appointmentDate: string | null | undefined,
  appointmentTime: string | null | undefined,
  now: Date = new Date(),
  timeZone: string = 'Europe/Madrid'
): 'past' | 'future' {
  if (!appointmentDate || !appointmentTime) return 'past'

  const cleanDate = appointmentDate.split('T')[0].trim()
  const rawTime = appointmentTime.trim()
  const [h = '0', m = '0'] = rawTime.split(':')
  const cleanTime = `${h.padStart(2, '0')}:${m.slice(0, 2).padStart(2, '0')}`

  const todayStr = getLocalDateString(now, timeZone)
  const nowTimeStr = getLocalTimeString(now, timeZone)

  if (!todayStr || !nowTimeStr) return 'past'

  if (cleanDate < todayStr) return 'past'
  if (cleanDate > todayStr) return 'future'
  return cleanTime <= nowTimeStr ? 'past' : 'future'
}

/**
 * Retorna el día de la semana (0 = Domingo .. 6 = Sábado) para una fecha pura 'YYYY-MM-DD'
 * sin dependencia de la zona horaria del runtime. Retorna null si la fecha es inválida.
 */
export function getDayOfWeek(dateStr: string | null | undefined): number | null {
  if (!dateStr || typeof dateStr !== 'string') return null
  const cleanDate = dateStr.includes('T') ? dateStr.split('T')[0].trim() : dateStr.trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) return null
  const [y, m, d] = cleanDate.split('-').map(Number)
  const utc = new Date(Date.UTC(y, m - 1, d))
  if (
    isNaN(utc.getTime()) ||
    utc.getUTCFullYear() !== y ||
    utc.getUTCMonth() !== m - 1 ||
    utc.getUTCDate() !== d
  ) {
    return null
  }
  return utc.getUTCDay()
}

/**
 * Suma o resta días a una fecha en formato 'YYYY-MM-DD' de manera pura (Wall-Clock),
 * previniendo desvíos por huso horario UTC o cambios estacionales de hora (DST).
 */
export function addDaysToDateString(dateStr: string, days: number): string {
  if (!dateStr || typeof days !== 'number' || isNaN(days)) return dateStr || ''
  const trimmed = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr.trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return dateStr
  }
  const intDays = Math.trunc(days)
  const [yearStr, monthStr, dayStr] = trimmed.split('-')
  const y = parseInt(yearStr, 10)
  const m = parseInt(monthStr, 10) - 1
  const d = parseInt(dayStr, 10)
  const target = new Date(y, m, d + intDays, 12, 0, 0)
  if (isNaN(target.getTime())) return dateStr
  const targetY = target.getFullYear()
  const targetM = String(target.getMonth() + 1).padStart(2, '0')
  const targetD = String(target.getDate()).padStart(2, '0')
  return `${targetY}-${targetM}-${targetD}`
}

/**
 * Convierte un slot local de calendario ('YYYY-MM-DD' y 'HH:MM') en una zona horaria IANA dada
 * (por defecto 'Europe/Madrid') a una estampa de tiempo UTC exacta (Date), utilizando convergencia
 * en 2 pasos para resolver anomalías en los bordes de cambio de hora (DST).
 */
export function convertWallClockToUTC(
  dateStr: string,
  timeStr: string,
  timeZone: string = 'Europe/Madrid'
): Date | null {
  if (!dateStr || !timeStr) return null
  const cleanDate = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr.trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) return null

  const [year, month, day] = cleanDate.split('-').map(Number)
  const [hStr = '0', mStr = '0'] = timeStr.trim().split(':')
  const hour = parseInt(hStr, 10)
  const min = parseInt(mStr, 10)
  if (isNaN(hour) || isNaN(min)) return null

  const targetUtcMs = Date.UTC(year, month - 1, day, hour, min, 0)

  const getLocalUtcMs = (utcMs: number): number => {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        second: 'numeric',
        hour12: false,
      }).formatToParts(new Date(utcMs))
      const p: Record<string, string> = {}
      for (const { type, value } of parts) p[type] = value
      let h = parseInt(p.hour || '0', 10)
      if (h === 24) h = 0
      return Date.UTC(
        parseInt(p.year || '0', 10),
        parseInt(p.month || '1', 10) - 1,
        parseInt(p.day || '1', 10),
        h,
        parseInt(p.minute || '0', 10),
        parseInt(p.second || '0', 10)
      )
    } catch {
      return utcMs
    }
  }

  // Paso 1: Estimación inicial del offset
  const local1 = getLocalUtcMs(targetUtcMs)
  const offset1 = local1 - targetUtcMs
  const guess1 = targetUtcMs - offset1

  // Paso 2: Refinamiento para asegurar convergencia estricta en transición DST
  const local2 = getLocalUtcMs(guess1)
  const offset2 = local2 - guess1
  const finalMs = targetUtcMs - offset2

  return new Date(finalMs)
}


