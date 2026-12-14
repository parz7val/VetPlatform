import { describe, it, expect } from 'vitest'
import { z } from 'zod'
import { urlSecurityService } from '../url-security.service'

describe('UrlSecurityService (SOLID & BFF Architecture Unit Tests)', () => {
  const sampleSchema = z.object({
    vetId: z.string().uuid(),
    petId: z.string().uuid().optional(),
    step: z.number().int().positive(),
  })

  it('encrypts and decrypts valid payloads with Zod schema validation', () => {
    const payload = {
      vetId: '550e8400-e29b-41d4-a716-446655440000',
      petId: '123e4567-e89b-12d3-a456-426614174000',
      step: 2,
    }

    const token = urlSecurityService.encryptPayload(payload)
    expect(token).toBeTypeOf('string')
    expect(token.length).toBeGreaterThan(10)

    const decrypted = urlSecurityService.decryptPayload(token, sampleSchema)
    expect(decrypted).toEqual(payload)
  })

  it('rejects decrypted payload if Zod schema validation fails (0 logic failures)', () => {
    const invalidPayload = {
      vetId: 'not-a-uuid', // Invalid UUID
      step: -5,            // Negative step
    }

    // Encrypt directly without schema
    const token = urlSecurityService.encryptPayload(invalidPayload)

    // Decrypt with Zod schema -> should fail validation and return null safely
    const decrypted = urlSecurityService.decryptPayload(token, sampleSchema)
    expect(decrypted).toBeNull()
  })

  it('handles invalid or empty tokens gracefully', () => {
    expect(urlSecurityService.decryptPayload('')).toBeNull()
    expect(urlSecurityService.decryptPayload('invalid-token-string')).toBeNull()
  })
})
