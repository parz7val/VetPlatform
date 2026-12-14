import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

describe('Security: url-crypto Fail-Closed in Production', () => {
  const originalEnv = process.env

  beforeEach(() => {
    vi.resetModules()
    process.env = { ...originalEnv }
  })

  afterEach(() => {
    process.env = originalEnv
  })

  it('[A-2 Exploit Prevention] throws or refuses to use static fallback key in production when URL_ENCRYPTION_SECRET is missing', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    delete (process.env as Record<string, string | undefined>).URL_ENCRYPTION_SECRET

    const { encryptUrlData: prodEncrypt } = await import('../url-crypto')

    // In production without secret, it must throw an error rather than silently using a hardcoded default key
    expect(() => {
      prodEncrypt({ test: 123 })
    }).toThrow(/URL_ENCRYPTION_SECRET/)
  })
})
