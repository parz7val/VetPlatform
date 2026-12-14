import { describe, it, expect } from 'vitest'
import {
  parseSafeDate,
  formatDate,
  formatDateTime,
  formatTime,
  timeAgo,
  formatAppointmentSlot,
} from '../date'
import { getSpainCalibratedDate } from '../../appointments/visual-style'
import { groupByDate } from '../../appointments/owner-calendar'

describe('Centralized Date Utility (src/lib/utils/date.ts)', () => {
  describe('parseSafeDate', () => {
    it('should return null on null, undefined or empty strings', () => {
      expect(parseSafeDate(null)).toBeNull()
      expect(parseSafeDate(undefined)).toBeNull()
      expect(parseSafeDate('')).toBeNull()
      expect(parseSafeDate('   ')).toBeNull()
      expect(parseSafeDate('invalid-date')).toBeNull()
    })

    it('should safely append T12:00:00 to YYYY-MM-DD to avoid UTC rollover', () => {
      const parsed = parseSafeDate('2026-09-16')
      expect(parsed).not.toBeNull()
      expect(parsed?.getHours()).toBe(12)
    })

    it('should correctly parse ISO strings and Date objects', () => {
      const iso = '2026-09-16T15:30:00.000Z'
      const parsed = parseSafeDate(iso)
      expect(parsed?.toISOString()).toBe(iso)

      const dateObj = new Date('2026-09-16T15:30:00Z')
      expect(parseSafeDate(dateObj)?.getTime()).toBe(dateObj.getTime())
    })
  })

  describe('formatDate', () => {
    it('should format short date (2-digit day and month)', () => {
      const formatted = formatDate('2026-09-16', 'short')
      expect(formatted).toBe('16/09/2026')
    })

    it('should format medium date', () => {
      const formatted = formatDate('2026-09-16', 'medium')
      expect(formatted).toMatch(/16\s+sept\.?\s+2026/)
    })

    it('should format long date', () => {
      const formatted = formatDate('2026-09-16', 'long')
      expect(formatted).toBe('16 de septiembre de 2026')
    })

    it('should format full date with weekday', () => {
      const formatted = formatDate('2026-09-16', 'full')
      expect(formatted).toMatch(/miércoles,\s+16\s+de\s+septiembre\s+de\s+2026/)
    })

    it('should return fallback string on invalid or null dates', () => {
      expect(formatDate(null, 'short', 'N/A')).toBe('N/A')
      expect(formatDate('invalid', 'medium', '-')).toBe('-')
    })
  })

  describe('formatDateTime & formatTime', () => {
    it('should format time correctly', () => {
      const date = new Date('2026-09-16T14:45:00')
      const formatted = formatTime(date)
      expect(formatted).toBe('14:45')
    })

    it('should format date and time together', () => {
      const date = new Date('2026-09-16T14:45:00')
      const formatted = formatDateTime(date)
      expect(formatted).toContain('14:45')
      expect(formatted).toMatch(/16\s+sept\.?\s+2026/)
    })
  })

  describe('timeAgo', () => {
    it('should return "ahora" for events less than 60 seconds ago', () => {
      const now = new Date()
      expect(timeAgo(now)).toBe('ahora')
    })

    it('should return minutes compact format', () => {
      const fiveMinsAgo = new Date(Date.now() - 5 * 60 * 1000)
      expect(timeAgo(fiveMinsAgo)).toBe('5m')
      expect(timeAgo(fiveMinsAgo, { compact: false })).toBe('hace 5 min')
    })

    it('should return hours compact format', () => {
      const twoHoursAgo = new Date(Date.now() - 2 * 3600 * 1000)
      expect(timeAgo(twoHoursAgo)).toBe('2h')
      expect(timeAgo(twoHoursAgo, { compact: false })).toBe('hace 2 h')
    })

    it('should return days compact format', () => {
      const threeDaysAgo = new Date(Date.now() - 3 * 86400 * 1000)
      expect(timeAgo(threeDaysAgo)).toBe('3d')
      expect(timeAgo(threeDaysAgo, { compact: false })).toBe('hace 3 días')
    })

    it('should fallback to short date for events older than 7 days', () => {
      const tenDaysAgo = new Date(Date.now() - 10 * 86400 * 1000)
      const res = timeAgo(tenDaysAgo)
      expect(res).not.toMatch(/^\d+d$/)
      expect(res.length).toBeGreaterThan(0)
    })
  })
})

import {
  timeToMinutes,
  getLocalDateString,
  getLocalTimeString,
  isAppointmentPastOrFuture,
  convertWallClockToUTC,
} from '../time'

describe('Centralized Time Utility (src/lib/utils/time.ts)', () => {
  describe('timeToMinutes', () => {
    it('converts HH:MM to minutes since midnight', () => {
      expect(timeToMinutes('00:00')).toBe(0)
      expect(timeToMinutes('01:30')).toBe(90)
      expect(timeToMinutes('14:45')).toBe(14 * 60 + 45)
      expect(timeToMinutes('23:59')).toBe(23 * 60 + 59)
    })

    it('returns 0 for invalid or null inputs', () => {
      expect(timeToMinutes(null)).toBe(0)
      expect(timeToMinutes(undefined)).toBe(0)
      expect(timeToMinutes('')).toBe(0)
      expect(timeToMinutes('invalid')).toBe(0)
    })
  })

  describe('getLocalDateString & getLocalTimeString', () => {
    it('formats date and time accurately across different timezones', () => {
      // 2026-03-10T23:30:00.000Z:
      // In Europe/Madrid (UTC+1): 2026-03-11 00:30
      // In America/Santiago (UTC-3 / UTC-4): 2026-03-10 20:30 (or 19:30)
      const utcInstant = new Date('2026-03-10T23:30:00.000Z')

      const madridDate = getLocalDateString(utcInstant, 'Europe/Madrid')
      const madridTime = getLocalTimeString(utcInstant, 'Europe/Madrid')
      expect(madridDate).toBe('2026-03-11')
      expect(madridTime).toBe('00:30')

      const santiagoDate = getLocalDateString(utcInstant, 'America/Santiago')
      expect(santiagoDate).toBe('2026-03-10')
    })
  })

  describe('isAppointmentPastOrFuture (Wall-Clock Comparison)', () => {
    const fixedNow = new Date('2026-03-10T14:00:00.000Z') // 15:00 in Europe/Madrid (UTC+1)

    it('classifies past dates as past', () => {
      expect(isAppointmentPastOrFuture('2026-03-09', '10:00', fixedNow, 'Europe/Madrid')).toBe('past')
      expect(isAppointmentPastOrFuture('2025-12-31', '18:00', fixedNow, 'Europe/Madrid')).toBe('past')
    })

    it('classifies future dates as future', () => {
      expect(isAppointmentPastOrFuture('2026-03-12', '09:00', fixedNow, 'Europe/Madrid')).toBe('future')
      expect(isAppointmentPastOrFuture('2027-01-01', '08:00', fixedNow, 'Europe/Madrid')).toBe('future')
    })

    it('classifies same-day appointments by local clinic time', () => {
      // In Madrid at 14:00 UTC, the local time is 15:00
      // 14:30 Madrid is in the past
      expect(isAppointmentPastOrFuture('2026-03-10', '14:30', fixedNow, 'Europe/Madrid')).toBe('past')
      // 15:00 Madrid is in the past (already reached)
      expect(isAppointmentPastOrFuture('2026-03-10', '15:00', fixedNow, 'Europe/Madrid')).toBe('past')
      // 16:00 Madrid is in the future
      expect(isAppointmentPastOrFuture('2026-03-10', '16:00', fixedNow, 'Europe/Madrid')).toBe('future')
    })

    it('handles ISO strings in appointmentDate without crashing', () => {
      expect(isAppointmentPastOrFuture('2026-03-12T00:00:00.000Z', '10:00:00', fixedNow, 'Europe/Madrid')).toBe('future')
      expect(isAppointmentPastOrFuture('2026-03-08T00:00:00.000Z', '10:00:00', fixedNow, 'Europe/Madrid')).toBe('past')
    })

    it('safely handles null or undefined appointmentDate and appointmentTime without crashing', () => {
      expect(isAppointmentPastOrFuture(null, '10:00', fixedNow, 'Europe/Madrid')).toBe('past')
      expect(isAppointmentPastOrFuture('2026-03-12', null, fixedNow, 'Europe/Madrid')).toBe('past')
      expect(isAppointmentPastOrFuture(null, null, fixedNow, 'Europe/Madrid')).toBe('past')
    })

    it('accurately compares hours without leading zero padding (e.g. "9:00" vs "15:00")', () => {
      // In Madrid at 14:00 UTC, now is 15:00.
      // 9:00 AM today must be classified as past
      expect(isAppointmentPastOrFuture('2026-03-10', '9:00', fixedNow, 'Europe/Madrid')).toBe('past')
      // 9:30 AM today must be classified as past
      expect(isAppointmentPastOrFuture('2026-03-10', '9:30', fixedNow, 'Europe/Madrid')).toBe('past')
    })
  })

  describe('Regression & Hardening (Phase 1 Audit)', () => {
    it('parseSafeDate safely parses Unix Epoch 0 and returns an immutable clone', () => {
      const epoch = parseSafeDate(0)
      expect(epoch).not.toBeNull()
      expect(epoch?.getTime()).toBe(0)

      const original = new Date('2026-09-16T12:00:00Z')
      const cloned = parseSafeDate(original)
      expect(cloned).not.toBe(original) // Distinct instance!
      expect(cloned?.getTime()).toBe(original.getTime())
    })

    it('parseSafeDate rejects impossible calendar dates like 2026-02-31', () => {
      expect(parseSafeDate('2026-02-31')).toBeNull()
      expect(parseSafeDate('2026-04-31')).toBeNull()
    })

    it('formatDate safely handles null optionsOrPreset without TypeError', () => {
      expect(formatDate('2026-09-16', null as any, 'FALLBACK')).toBeDefined()
    })

    it('formatDateTime and formatTime support timeZone parameter', () => {
      const utcInstant = new Date('2026-09-16T12:00:00.000Z')
      const madridTime = formatTime(utcInstant, { timeZone: 'Europe/Madrid' })
      const santiagoTime = formatTime(utcInstant, { timeZone: 'America/Santiago' })
      expect(madridTime).not.toBe(santiagoTime)
    })

    it('timeAgo handles slight network clock skew gracefully and uses singular "día"', () => {
      const slightFuture = new Date(Date.now() + 5000)
      expect(timeAgo(slightFuture)).toBe('ahora')

      const oneDayAgo = new Date(Date.now() - 86400 * 1000 - 1000)
      expect(timeAgo(oneDayAgo, { compact: false })).toBe('hace 1 día')
    })

    it('timeToMinutes supports 12-hour AM/PM formats', () => {
      expect(timeToMinutes('02:30 PM')).toBe(14 * 60 + 30)
      expect(timeToMinutes('12:00 AM')).toBe(0)
      expect(timeToMinutes('12:30 PM')).toBe(12 * 60 + 30)
      expect(timeToMinutes('08:15 AM')).toBe(8 * 60 + 15)
    })

    it('getLocalDateString and getLocalTimeString return empty string on invalid Date', () => {
      const invalid = new Date('invalid')
      expect(getLocalDateString(invalid)).toBe('')
      expect(getLocalTimeString(invalid)).toBe('')
    })
  })

  describe('Phase 2: DST Calibration & Dual-Time Display for Videoconsultas', () => {
    it('convertWallClockToUTC and getSpainCalibratedDate accurately handle DST transitions without 1-hour jump', () => {
      // 2026-03-29 at 01:30 in Europe/Madrid is CET (UTC+1).
      // Expected UTC timestamp: 2026-03-29T00:30:00.000Z
      const calibrated = getSpainCalibratedDate('2026-03-29', '01:30')
      expect(calibrated.toISOString()).toBe('2026-03-29T00:30:00.000Z')

      const utcTime = convertWallClockToUTC('2026-03-29', '01:30', 'Europe/Madrid')
      expect(utcTime?.toISOString()).toBe('2026-03-29T00:30:00.000Z')

      // Summer time (CEST, UTC+2)
      const summerTime = convertWallClockToUTC('2026-06-15', '10:30', 'Europe/Madrid')
      expect(summerTime?.toISOString()).toBe('2026-06-15T08:30:00.000Z')
    })

    it('formatAppointmentSlot formats presencial appointments with clean clinic time', () => {
      const res = formatAppointmentSlot('2026-06-15', '11:30', {
        modality: 'presencial',
        clinicTimeZone: 'Europe/Madrid',
        userTimeZone: 'America/Santiago',
      })
      expect(res).toBe('11:30')
    })

    it('formatAppointmentSlot formats videoconsultas with single time when timezones match', () => {
      const res = formatAppointmentSlot('2026-06-15', '11:30', {
        modality: 'videollamada',
        clinicTimeZone: 'Europe/Madrid',
        userTimeZone: 'Europe/Madrid',
      })
      expect(res).toBe('11:30')
    })

    it('formatAppointmentSlot formats videoconsultas with dual time when timezones differ', () => {
      // In Europe/Madrid at 11:30 on 2026-06-15 (CEST, UTC+2):
      // In Atlantic/Canary (WEST, UTC+1), it is 10:30.
      const res = formatAppointmentSlot('2026-06-15', '11:30', {
        modality: 'videollamada',
        clinicTimeZone: 'Europe/Madrid',
        userTimeZone: 'Atlantic/Canary',
        clinicLabel: 'Madrid',
      })
      expect(res).toBe('10:30 (Tu hora) · 11:30 (Madrid)')
    })

    it('groupByDate in owner-calendar sorts appointments by numerical time instead of raw string compare', () => {
      const list = [
        { id: '1', appointment_date: '2026-06-15', appointment_time: '10:00' },
        { id: '2', appointment_date: '2026-06-15', appointment_time: '9:00' },
        { id: '3', appointment_date: '2026-06-15', appointment_time: '14:30' },
        { id: '4', appointment_date: '2026-06-15', appointment_time: '08:30' },
      ]
      const grouped = groupByDate(list)
      const daySlots = grouped.get('2026-06-15')
      expect(daySlots).toBeDefined()
      const times = daySlots!.map(s => s.appointment_time)
      expect(times).toEqual(['08:30', '9:00', '10:00', '14:30'])
    })
  })
})



