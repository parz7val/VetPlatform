import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockSend = vi.fn().mockResolvedValue({ data: { id: 'msg-1' }, error: null })

vi.mock('resend', () => ({
  Resend: class MockResend {
    emails = {
      send: mockSend,
    }
  },
}))

describe('Email Template Security & Defensive Parsing (SEC-07 & SEC-08)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.RESEND_API_KEY = 're_test_mock_key'
  })

  it('escapes HTML payloads and does not throw when ownerName is undefined at runtime', async () => {
    const { sendNewMessageToOwnerEmail } = await import('../email')

    await expect(
      sendNewMessageToOwnerEmail({
        to: 'owner@test.com',
        ownerName: undefined as any,
        clinicName: '<script>evil()</script>',
        subject: 'Consulta <img src=x onerror=alert(1)>',
        preview: 'Haz clic <a href="https://phishing.test">aquí</a>',
        threadUrl: 'javascript:alert(1)',
      })
    ).resolves.toBeDefined()

    expect(mockSend).toHaveBeenCalledTimes(1)
    const html = mockSend.mock.calls[0][0].html as string
    expect(html).toContain('Hola Hola,')
    expect(html).not.toContain('<script>evil()</script>')
    expect(html).toContain('&lt;script&gt;evil()&lt;/script&gt;')
    expect(html).not.toContain('href="javascript:alert(1)"')
    expect(html).not.toContain('<img src=x')
  })
})
