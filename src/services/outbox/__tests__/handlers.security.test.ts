import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { OUTBOX_HANDLERS } from '../handlers'
import * as emailModule from '@/lib/email'
import * as insertNotifModule from '@/lib/notifications/insert'
import type { OutboxEventRecord } from '@/types/outbox'

describe('Outbox Handlers Security & Reliability (SEC-25 & SEC-26)', () => {
  const originalResendKey = process.env.RESEND_API_KEY

  beforeEach(() => {
    vi.restoreAllMocks()
    process.env.RESEND_API_KEY = 're_test_mock_key'
  })

  afterEach(() => {
    if (originalResendKey === undefined) delete process.env.RESEND_API_KEY
    else process.env.RESEND_API_KEY = originalResendKey
  })

  it('escapes HTML user inputs and throws when Resend returns an error response (SEC-25, SEC-26)', async () => {
    vi.spyOn(insertNotifModule, 'insertNotification').mockResolvedValue(true)

    const sendSpy = vi.fn().mockResolvedValue({
      data: null,
      error: { message: 'rate limit exceeded' },
    })
    vi.spyOn(emailModule, 'resend').mockReturnValue({
      emails: { send: sendSpy },
    } as any)

    const evt: OutboxEventRecord = {
      id: 'evt-1',
      event_type: 'appointment.created',
      aggregate_type: 'appointment',
      aggregate_id: 'appt-1',
      payload: {
        appointmentDate: '2026-10-15',
        appointmentTime: '11:00',
        ownerId: 'owner-1',
        vetId: 'vet-1',
        ownerEmail: 'owner@test.com',
        vetEmail: 'vet@test.com',
        ownerName: '<script>alert(1)</script>',
        petName: '<img src=x onerror=alert(2)>',
        vetName: 'Dr. "Evil"',
        reason: '<b>Phishing</b> <a href="http://evil.com">click</a>',
      },
      status: 'processing',
      retry_count: 0,
      max_retries: 5,
      scheduled_for: new Date().toISOString(),
      created_at: new Date().toISOString(),
    }

    await expect(OUTBOX_HANDLERS['appointment.created'](evt, {} as any)).rejects.toThrow(
      'Error enviando emails de outbox'
    )

    expect(sendSpy).toHaveBeenCalledTimes(2)
    const ownerHtml = sendSpy.mock.calls[0][0].html as string
    expect(ownerHtml).not.toContain('<script>alert(1)</script>')
    expect(ownerHtml).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(ownerHtml).not.toContain('<img src=x')
    expect(ownerHtml).not.toContain('<a href="http://evil.com">')
  })
})
