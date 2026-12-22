import { describe, it, expect } from 'vitest'
import {
  addDaysToDateString,
  getDayOfWeek,
  getLocalDateString,
  getLocalTimeString,
  timeToMinutes,
  isAppointmentPastOrFuture,
} from '../time'

describe('Centralized Time & Wall-Clock Utility (src/lib/utils/time.ts)', () => {
  describe('addDaysToDateString', () => {
    it('adds days correctly without timezone rollover', () => {
      expect(addDaysToDateString('2026-09-21', 1)).toBe('2026-09-22')
      expect(addDaysToDateString('2026-09-21', 10)).toBe('2026-10-01')
      expect(addDaysToDateString('2026-12-31', 1)).toBe('2027-01-01')
      expect(addDaysToDateString('2026-02-28', 1)).toBe('2026-03-01')
    })

    it('subtracts days correctly', () => {
      expect(addDaysToDateString('2026-09-21', -1)).toBe('2026-09-20')
      expect(addDaysToDateString('2026-01-01', -1)).toBe('2025-12-31')
    })

    it('handles ISO timestamps with T by extracting the date portion', () => {
      expect(addDaysToDateString('2026-09-21T15:30:00Z', 5)).toBe('2026-09-26')
    })

    it('returns empty string or fallback on invalid input', () => {
      expect(addDaysToDateString('', 1)).toBe('')
      expect(addDaysToDateString('invalid-date', 1)).toBe('invalid-date')
    })
  })

  describe('getLocalDateString & getLocalTimeString', () => {
    it('formats a date according to Europe/Madrid timezone', () => {
      // 2026-09-21 at 23:30:00 UTC is 2026-09-22 at 01:30:00 CEST (UTC+2)
      const lateUtc = new Date('2026-09-21T23:30:00Z')
      expect(getLocalDateString(lateUtc, 'Europe/Madrid')).toBe('2026-09-22')
      expect(getLocalTimeString(lateUtc, 'Europe/Madrid')).toBe('01:30')
    })

    it('formats a date in UTC', () => {
      const lateUtc = new Date('2026-09-21T23:30:00Z')
      expect(getLocalDateString(lateUtc, 'UTC')).toBe('2026-09-21')
      expect(getLocalTimeString(lateUtc, 'UTC')).toBe('23:30')
    })
  })

  describe('timeToMinutes', () => {
    it('converts HH:MM strings to total minutes', () => {
      expect(timeToMinutes('09:30')).toBe(570)
      expect(timeToMinutes('00:00')).toBe(0)
      expect(timeToMinutes('23:59')).toBe(1439)
      expect(timeToMinutes(null)).toBe(0)
      expect(timeToMinutes('')).toBe(0)
    })
  })

  describe('isAppointmentPastOrFuture', () => {
    it('evaluates past, today, and future appointments correctly against clinic timezone', () => {
      const fixedNow = new Date('2026-09-21T10:00:00Z') // 12:00 CEST

      expect(isAppointmentPastOrFuture('2026-09-20', '10:00', fixedNow, 'Europe/Madrid')).toBe('past')
      expect(isAppointmentPastOrFuture('2026-09-22', '10:00', fixedNow, 'Europe/Madrid')).toBe('future')

      // Same day comparisons: current local time is 12:00
      expect(isAppointmentPastOrFuture('2026-09-21', '11:00', fixedNow, 'Europe/Madrid')).toBe('past')
      expect(isAppointmentPastOrFuture('2026-09-21', '13:00', fixedNow, 'Europe/Madrid')).toBe('future')
    })
  })

  describe('getDayOfWeek', () => {
    it('returns UTC-independent weekday (0..6) for valid calendar dates', () => {
      expect(getDayOfWeek('2026-09-21')).toBe(1) // Monday
      expect(getDayOfWeek('2026-09-20')).toBe(0) // Sunday
      expect(getDayOfWeek('2026-09-26')).toBe(6) // Saturday
      expect(getDayOfWeek('2026-09-21T23:30:00Z')).toBe(1)
    })

    it('returns null for invalid or impossible calendar dates', () => {
      expect(getDayOfWeek(null)).toBeNull()
      expect(getDayOfWeek('')).toBeNull()
      expect(getDayOfWeek('2026-02-31')).toBeNull()
      expect(getDayOfWeek('not-a-date')).toBeNull()
    })
  })
})
