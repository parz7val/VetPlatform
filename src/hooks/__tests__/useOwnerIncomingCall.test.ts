import { describe, it, expect } from 'vitest'
import {
  calculatePiPPosition,
  isNotificationRingingStale,
  isCallTriggerNotification,
  CALL_TRIGGER_NOTIFICATION_TYPES,
} from '../useOwnerIncomingCall'

describe('useOwnerIncomingCall Utilities', () => {
  describe('isCallTriggerNotification', () => {
    it('returns true for all supported call notification types', () => {
      expect(CALL_TRIGGER_NOTIFICATION_TYPES).toContain('video_call_ringing')
      expect(isCallTriggerNotification('video_call_ringing')).toBe(true)
      expect(isCallTriggerNotification('immediate_accepted')).toBe(true)
      expect(isCallTriggerNotification('video_call_accepted')).toBe(true)
    })

    it('returns false for unrelated or empty notification types', () => {
      expect(isCallTriggerNotification('appointment_confirmed')).toBe(false)
      expect(isCallTriggerNotification('video_call_ended')).toBe(false)
      expect(isCallTriggerNotification('new_message')).toBe(false)
      expect(isCallTriggerNotification('')).toBe(false)
      expect(isCallTriggerNotification(null)).toBe(false)
      expect(isCallTriggerNotification(undefined)).toBe(false)
    })
  })

  describe('isNotificationRingingStale', () => {
    it('returns false for undefined or null createdAt', () => {
      expect(isNotificationRingingStale(undefined)).toBe(false)
      expect(isNotificationRingingStale('')).toBe(false)
    })

    it('returns false for fresh notification (< 3 minutes)', () => {
      const freshIso = new Date(Date.now() - 30 * 1000).toISOString()
      expect(isNotificationRingingStale(freshIso)).toBe(false)
    })

    it('returns true for stale notification (> 3 minutes)', () => {
      const staleIso = new Date(Date.now() - 4 * 60 * 1000).toISOString()
      expect(isNotificationRingingStale(staleIso)).toBe(true)
    })
  })

  describe('calculatePiPPosition', () => {
    it('constrains PiP within window bounds', () => {
      const pos = calculatePiPPosition(1000, 800, 950, 750, { width: 360, height: 216 }, 8)
      expect(pos.x).toBeLessThanOrEqual(1000 - 360 - 8)
      expect(pos.y).toBeLessThanOrEqual(800 - 216 - 8)
      expect(pos.x).toBeGreaterThanOrEqual(8)
      expect(pos.y).toBeGreaterThanOrEqual(8)
    })

    it('prevents negative coordinates beyond left/top margin', () => {
      const pos = calculatePiPPosition(1000, 800, -50, -50, { width: 360, height: 216 }, 8)
      expect(pos.x).toBe(8)
      expect(pos.y).toBe(8)
    })
  })
})
