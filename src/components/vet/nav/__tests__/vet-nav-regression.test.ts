import { describe, it, expect } from 'vitest'
import { isNotificationRingingStale, isCallSessionStale } from '@/hooks/useVetIncomingCall'
import { getVetRoleLabel, isNavItemActive } from '@/components/vet/nav/vet-nav-items'
import { getLocalDateString } from '@/lib/utils/time'

describe('Vet Navigation & Realtime Call Suite — Preventive Regression Suite', () => {
  it('correctly validates stale ringing call notifications (>3 minutes)', () => {
    const freshTimestamp = new Date(Date.now() - 30 * 1000).toISOString() // 30 sec ago
    expect(isNotificationRingingStale(freshTimestamp)).toBe(false)

    const staleTimestamp = new Date(Date.now() - 5 * 60 * 1000).toISOString() // 5 min ago
    expect(isNotificationRingingStale(staleTimestamp)).toBe(true)
  })

  it('correctly flags stale call sessions by date or duration', () => {
    const now = Date.now()
    const freshSession = {
      status: 'ringing',
      created_at: new Date(now - 60 * 1000).toISOString(),
    }
    const todayStr = getLocalDateString(new Date(now), 'Europe/Madrid')
    expect(isCallSessionStale(freshSession, todayStr, now)).toBe(false)

    const staleRingingSession = {
      status: 'ringing',
      created_at: new Date(now - 4 * 60 * 1000).toISOString(),
    }
    expect(isCallSessionStale(staleRingingSession, todayStr, now)).toBe(true)

    const stalePastDateSession = {
      status: 'ringing',
      created_at: new Date(now - 30 * 1000).toISOString(),
    }
    expect(isCallSessionStale(stalePastDateSession, '2020-01-01', now)).toBe(true)
  })

  it('formats vet role labels according to gender', () => {
    expect(getVetRoleLabel('veterinarian', 'male')).toBe('Veterinario')
    expect(getVetRoleLabel('veterinarian', 'female')).toBe('Veterinaria')
    expect(getVetRoleLabel('veterinarian', null)).toBe('Veterinario/a')
    expect(getVetRoleLabel('superadmin')).toBe('superadmin')
  })

  it('evaluates active navigation item paths correctly', () => {
    expect(isNavItemActive('/vet/dashboard', '/vet/dashboard')).toBe(true)
    expect(isNavItemActive('/vet/appointments', '/vet/dashboard')).toBe(false)
    expect(isNavItemActive('/vet/appointments/123', '/vet/appointments')).toBe(true)
    expect(isNavItemActive('/vet/patients', '/vet/patients')).toBe(true)
  })
})
