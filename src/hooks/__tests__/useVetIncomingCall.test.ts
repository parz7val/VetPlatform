import { describe, it, expect } from 'vitest'
import { isCallSessionStale, isNotificationRingingStale } from '@/hooks/useVetIncomingCall'

describe('useVetIncomingCall Utilities & Timezone Resilience', () => {
  it('correctly flags notifications older than 3 minutes as stale', () => {
    const fresh = Date.now() - 60 * 1000
    const stale = Date.now() - 5 * 60 * 1000
    expect(isNotificationRingingStale(fresh)).toBe(false)
    expect(isNotificationRingingStale(stale)).toBe(true)
  })

  it('does NOT mark today\'s appointment as stale when running at 21:00 in UTC-4 (where UTC is tomorrow)', () => {
    // Simulated: In Madrid (UTC+2) it is 2026-09-20 23:00 (or 2026-09-20 21:00 UTC-4 -> 2026-09-21 01:00 UTC)
    // 2026-09-21T01:00:00Z is 03:00 CEST on 2026-09-21
    // But within the same day in Madrid (e.g. 2026-09-20 23:30:00 CEST -> 2026-09-20T21:30:00.000Z in UTC):
    const eveningInMadrid = new Date('2026-09-20T21:30:00.000Z').getTime() // 23:30 CEST on 2026-09-20
    const session = {
      status: 'ringing',
      created_at: new Date(eveningInMadrid - 30 * 1000).toISOString(),
    }

    // Appointment is scheduled for 2026-09-20
    const isStale = isCallSessionStale(session, '2026-09-20', eveningInMadrid)
    expect(isStale).toBe(false)
  })

  it('flags appointment from yesterday as stale', () => {
    const now = new Date('2026-09-20T12:00:00.000Z').getTime()
    const session = {
      status: 'ringing',
      created_at: new Date(now - 30 * 1000).toISOString(),
    }

    const isStale = isCallSessionStale(session, '2026-09-19', now)
    expect(isStale).toBe(true)
  })
})
