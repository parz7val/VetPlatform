import { describe, it, expect } from 'vitest'
import { medicalServiceSchema, paymentSchema, checkoutSchema } from './billing'

describe('Billing Service — Zod Validation Schemas', () => {
  describe('medicalServiceSchema', () => {
    it('validates a valid medical service payload', () => {
      const validPayload = {
        name: 'Consulta General',
        description: 'Chequeo completo de salud',
        price: 35.50,
        duration_minutes: 30,
        modality: 'ambas',
        is_active: true,
        is_home_service: false,
        is_bundleable: true,
        available_regions: ['Madrid', 'Barcelona'],
        cancellation_policy: '2h',
      }
      const parsed = medicalServiceSchema.safeParse(validPayload)
      expect(parsed.success).toBe(true)
      if (parsed.success) {
        expect(parsed.data.name).toBe('Consulta General')
        expect(parsed.data.price).toBe(35.50)
      }
    })

    it('rejects a negative price', () => {
      const invalidPayload = {
        name: 'Servicio Erróneo',
        price: -10,
        duration_minutes: 20,
        modality: 'presencial',
      }
      const parsed = medicalServiceSchema.safeParse(invalidPayload)
      expect(parsed.success).toBe(false)
    })

    it('rejects duration under 10 minutes', () => {
      const invalidPayload = {
        name: 'Express Check',
        price: 15,
        duration_minutes: 5,
        modality: 'videollamada',
      }
      const parsed = medicalServiceSchema.safeParse(invalidPayload)
      expect(parsed.success).toBe(false)
    })

    it('rejects an invalid modality option', () => {
      const invalidPayload = {
        name: 'Servicio Raro',
        price: 25,
        duration_minutes: 30,
        modality: 'telepatia' as any,
      }
      const parsed = medicalServiceSchema.safeParse(invalidPayload)
      expect(parsed.success).toBe(false)
    })
  })

  describe('paymentSchema', () => {
    it('validates a correct payment payload with valid UUID idempotencyKey', () => {
      const validPayment = {
        invoiceId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        amount: 50.00,
        paymentMethod: 'credit_card',
        idempotencyKey: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
      }
      const parsed = paymentSchema.safeParse(validPayment)
      expect(parsed.success).toBe(true)
    })

    it('rejects payment with non-UUID idempotencyKey', () => {
      const invalidPayment = {
        invoiceId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        amount: 50.00,
        paymentMethod: 'credit_card',
        idempotencyKey: 'not-a-uuid',
      }
      const parsed = paymentSchema.safeParse(invalidPayment)
      expect(parsed.success).toBe(false)
    })

    it('rejects zero or negative payment amounts', () => {
      const invalidPayment = {
        invoiceId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        amount: 0,
        paymentMethod: 'cash',
        idempotencyKey: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
      }
      const parsed = paymentSchema.safeParse(invalidPayment)
      expect(parsed.success).toBe(false)
    })
  })

  describe('checkoutSchema', () => {
    it('validates a correct checkout payload with default credit_card method', () => {
      const validCheckout = {
        appointmentId: 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33',
        amount: 40.00,
        idempotencyKey: 'd0eebc99-9c0b-4ef8-bb6d-6bb9bd380a44',
      }
      const parsed = checkoutSchema.safeParse(validCheckout)
      expect(parsed.success).toBe(true)
      if (parsed.success) {
        expect(parsed.data.paymentMethod).toBe('credit_card')
      }
    })

    it('rejects checkout with invalid appointment UUID', () => {
      const invalidCheckout = {
        appointmentId: 'bad-uuid',
        amount: 40.00,
        idempotencyKey: 'd0eebc99-9c0b-4ef8-bb6d-6bb9bd380a44',
      }
      const parsed = checkoutSchema.safeParse(invalidCheckout)
      expect(parsed.success).toBe(false)
    })
  })
})
