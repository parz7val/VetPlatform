import { describe, it, expect } from 'vitest'
import {
  isSafeInternalPath,
  isSafeHttpUrl,
  escapeHtml,
  sanitizeEmailHref,
} from '../url-safety'

describe('Security URL & HTML Safety Utilities', () => {
  describe('isSafeInternalPath', () => {
    it('accepts safe relative paths', () => {
      expect(isSafeInternalPath('/owner/dashboard')).toBe(true)
      expect(isSafeInternalPath('/owner/appointments/123?tab=chat')).toBe(true)
      expect(isSafeInternalPath('/')).toBe(true)
    })

    it('blocks protocol-relative, backslash, external URLs, and control chars (Open Redirect)', () => {
      expect(isSafeInternalPath('//evil.com')).toBe(false)
      expect(isSafeInternalPath('/\\evil.com')).toBe(false)
      expect(isSafeInternalPath('/\\\\evil.com')).toBe(false)
      expect(isSafeInternalPath('https://evil.com')).toBe(false)
      expect(isSafeInternalPath('javascript:alert(1)')).toBe(false)
      expect(isSafeInternalPath('/owner\r\nLocation: https://evil.com')).toBe(false)
      expect(isSafeInternalPath('')).toBe(false)
      expect(isSafeInternalPath(null)).toBe(false)
    })
  })

  describe('isSafeHttpUrl', () => {
    it('accepts valid http/https URLs and respects httpsOnly', () => {
      expect(isSafeHttpUrl('https://petfhans.com/doc')).toBe(true)
      expect(isSafeHttpUrl('http://example.com/path')).toBe(true)
      expect(isSafeHttpUrl('http://example.com/path', { httpsOnly: true })).toBe(false)
      expect(isSafeHttpUrl('https://example.com/path', { httpsOnly: true })).toBe(true)
    })

    it('rejects javascript:, data:, vbscript:, and relative paths', () => {
      expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false)
      expect(isSafeHttpUrl('data:text/html,<script>alert(1)</script>')).toBe(false)
      expect(isSafeHttpUrl('vbscript:msgbox(1)')).toBe(false)
      expect(isSafeHttpUrl('/relative/path')).toBe(false)
    })
  })

  describe('escapeHtml & sanitizeEmailHref', () => {
    it('escapes HTML meta-characters', () => {
      expect(escapeHtml('<script>alert("xss" & \'1\')</script>')).toBe(
        '&lt;script&gt;alert(&quot;xss&quot; &amp; &#39;1&#39;)&lt;/script&gt;'
      )
      expect(escapeHtml(null)).toBe('')
    })

    it('sanitizes email hrefs to fallback on unsafe protocols', () => {
      expect(sanitizeEmailHref('javascript:alert(1)', 'https://petfhans.com')).toBe('https://petfhans.com')
      expect(sanitizeEmailHref('https://petfhans.com/a?b=1&c=2')).toBe('https://petfhans.com/a?b=1&amp;c=2')
    })
  })
})
