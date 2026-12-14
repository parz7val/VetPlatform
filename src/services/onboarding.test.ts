import { describe, it, expect } from 'vitest'
import {
  identitySchema,
  verificationSchema,
  documentationSchema,
  profileSchema,
  signatureSchema,
} from './onboarding'

describe('Vet Onboarding Service — Zod Validation Schemas', () => {
  describe('identitySchema', () => {
    it('validates a correct identity step payload', () => {
      const validIdentity = {
        phone: '+34 612 345 678',
        university: 'Universidad Complutense de Madrid',
        specialty: 'Dermatología Canina',
        experience_years: 5,
        license_number: 'COL-28491',
      }
      const parsed = identitySchema.safeParse(validIdentity)
      expect(parsed.success).toBe(true)
    })

    it('rejects identity payload with empty phone', () => {
      const invalidIdentity = {
        phone: '  ',
        university: 'UCM',
        specialty: 'General',
        experience_years: 2,
        license_number: '12345',
      }
      const parsed = identitySchema.safeParse(invalidIdentity)
      expect(parsed.success).toBe(false)
    })
  })

  describe('verificationSchema — SSRF Protection', () => {
    it('accepts valid document paths starting with vet-documents/', () => {
      const validVerification = {
        id_number: '12345678Z',
        identity_doc_url: 'vet-documents/front-dni.pdf',
        identity_doc_back_url: 'vet-documents/back-dni.pdf',
        selfie_url: 'vet-documents/selfie.jpeg',
      }
      const parsed = verificationSchema.safeParse(validVerification)
      expect(parsed.success).toBe(true)
    })

    it('rejects external URLs in identity_doc_url to prevent SSRF', () => {
      const ssrfAttack = {
        id_number: '12345678Z',
        identity_doc_url: 'https://malicious-site.com/dni.pdf',
        identity_doc_back_url: 'vet-documents/back-dni.pdf',
      }
      const parsed = verificationSchema.safeParse(ssrfAttack)
      expect(parsed.success).toBe(false)
    })
  })

  describe('documentationSchema', () => {
    it('validates university degree and college cert paths', () => {
      const validDocs = {
        degree_url: 'vet-documents/degree.pdf',
        college_cert_url: 'vet-documents/cert.pdf',
      }
      const parsed = documentationSchema.safeParse(validDocs)
      expect(parsed.success).toBe(true)
    })
  })

  describe('profileSchema & signatureSchema', () => {
    it('validates bio and avatar URL', () => {
      const validProfile = {
        bio: 'Especialista en dermatología veterinaria con 5 años de experiencia.',
        avatar_url: 'https://example.com/avatar.jpg',
      }
      const parsed = profileSchema.safeParse(validProfile)
      expect(parsed.success).toBe(true)
    })

    it('validates signature URL path', () => {
      const validSignature = {
        signature_url: 'vet-documents/signature.png',
      }
      const parsed = signatureSchema.safeParse(validSignature)
      expect(parsed.success).toBe(true)
    })
  })
})
