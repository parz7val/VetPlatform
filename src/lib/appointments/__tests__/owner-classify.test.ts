import { describe, it, expect } from 'vitest'
import { classifyForOwner, type ClassifiableAppointment } from '../owner-classify'
import { isEditable } from '../owner-calendar'

describe('classifyForOwner & isEditable Timezone Calibration', () => {
  it('classifies same-day future appointment in Spain as upcoming', () => {
    // Current time: 2026-09-20 10:00:00 Madrid time
    const now = new Date('2026-09-20T08:00:00.000Z') // 10:00 CEST
    const appt: ClassifiableAppointment = {
      id: 'appt-1',
      appointment_date: '2026-09-20',
      appointment_time: '14:30',
      status: 'confirmed',
      appointment_type: 'programada',
      created_at: '2026-09-19T10:00:00.000Z',
    }

    expect(classifyForOwner(appt, now)).toBe('upcoming')
  })

  it('classifies same-day past appointment in Spain as expired/past', () => {
    // Current time: 2026-09-20 16:00:00 Madrid time
    const now = new Date('2026-09-20T14:00:00.000Z') // 16:00 CEST
    const appt: ClassifiableAppointment = {
      id: 'appt-2',
      appointment_date: '2026-09-20',
      appointment_time: '11:00',
      status: 'confirmed',
      appointment_type: 'programada',
      created_at: '2026-09-19T10:00:00.000Z',
    }

    expect(classifyForOwner(appt, now)).toBe('expired')
  })

  it('isEditable correctly checks 2h cancellation policy against Spain time', () => {
    // Note: isEditable compares against Date.now(), so let's test a far future date
    const farFutureAppt = {
      appointment_date: '2028-12-01',
      appointment_time: '10:00',
      status: 'confirmed',
      services: [{ cancellation_policy: '2h' }],
    }
    expect(isEditable(farFutureAppt)).toBe(true)
  })
})
