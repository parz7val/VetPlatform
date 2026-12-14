import { describe, it, expect } from 'vitest'
import { encryptUrlData, decryptUrlData, parseEncryptedOrRawParams } from '../url-crypto'

describe('AES-256-GCM URL Crypto Unit Tests', () => {
  it('encrypts and decrypts complex object payloads securely', () => {
    const payload = {
      vet_id: '550e8400-e29b-41d4-a716-446655440000',
      pet_id: '123e4567-e89b-12d3-a456-426614174000',
      step: 4,
      is_home: true,
    }

    const encryptedToken = encryptUrlData(payload)
    expect(encryptedToken).toBeTypeOf('string')
    expect(encryptedToken.length).toBeGreaterThan(10)
    // Verify token is URL-safe (no +, /, or = characters)
    expect(encryptedToken).not.toMatch(/[\+\/=]/)

    const decrypted = decryptUrlData<typeof payload>(encryptedToken)
    expect(decrypted).toEqual(payload)
  })

  it('handles string payloads cleanly', () => {
    const email = 'usuario.seguro@example.com'
    const token = encryptUrlData(email)
    const decrypted = decryptUrlData<string>(token)
    expect(decrypted).toBe(email)
  })

  it('rejects tampered or corrupt tokens gracefully without throwing', () => {
    const validToken = encryptUrlData({ id: 123 })
    // Tamper with one character
    const tamperedToken = validToken.slice(0, -2) + 'aX'

    const decrypted = decryptUrlData(tamperedToken)
    expect(decrypted).toBeNull()
  })

  it('parses encrypted params transparently via parseEncryptedOrRawParams', () => {
    const payload = { vetId: 'vet-123', petId: 'pet-456' }
    const token = encryptUrlData(payload)

    // Mock searchParams with ?data=token
    const searchParamsMock = {
      get: (k: string) => (k === 'data' ? token : null),
    }

    const result = parseEncryptedOrRawParams<{ vetId: string; petId: string }>(searchParamsMock)
    expect(result).toEqual(payload)
  })

  it('falls back to raw params gracefully if not encrypted', () => {
    const urlSearchParams = new URLSearchParams('vetId=vet-123')
    const result1 = parseEncryptedOrRawParams<{ vetId: string }>(urlSearchParams)
    expect(result1.vetId).toBe('vet-123')

    const plainObject = { vetId: 'vet-123' }
    const result2 = parseEncryptedOrRawParams<{ vetId: string }>(plainObject)
    expect(result2.vetId).toBe('vet-123')
  })
})
