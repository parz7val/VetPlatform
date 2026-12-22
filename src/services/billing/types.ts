import { z } from 'zod'

export const medicalServiceSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1, 'El nombre es obligatorio'),
  description: z.string().nullable().optional(),
  price: z
    .number()
    .min(0, 'El precio debe ser mayor o igual a 0')
    .max(99999999.99, 'El precio no puede exceder los 99.999.999,99'),
  duration_minutes: z.number().int().min(10, 'La duración mínima es de 10 minutos'),
  rest_minutes: z
    .number()
    .int()
    .min(0, 'El descanso mínimo es 0 min')
    .max(120, 'El descanso máximo es 120 min')
    .default(0),
  is_emergency: z.boolean().default(false),
  modality: z.enum(['presencial', 'videollamada', 'ambas']),
  is_active: z.boolean().default(true),
  is_home_service: z.boolean().default(false),
  location_lat: z.number().nullable().optional(),
  location_lng: z.number().nullable().optional(),
  location_address: z.string().nullable().optional(),
  is_bundleable: z.boolean().default(true),
  available_regions: z.array(z.string()).default([]),
  cancellation_policy: z.enum(['2h', '8h', '24h', 'never']).default('2h'),
})

export const paymentSchema = z.object({
  invoiceId: z.string().uuid('ID de factura inválido'),
  amount: z
    .number()
    .positive('El monto debe ser mayor a 0')
    .max(99999999.99, 'El monto no puede exceder los 99.999.999,99'),
  paymentMethod: z.string().min(1, 'El método de pago es obligatorio'),
  gatewayReferenceId: z.string().nullable().optional(),
  idempotencyKey: z.string().uuid('Clave de idempotencia inválida'),
})

export const checkoutSchema = z.object({
  appointmentId: z.string().uuid('ID de cita inválido'),
  amount: z
    .number()
    .min(0, 'El monto no puede ser negativo')
    .max(99999999.99, 'El monto no puede exceder los 99.999.999,99'),
  paymentMethod: z.string().min(1, 'El método de pago es obligatorio').optional().default('credit_card'),
  idempotencyKey: z.string().uuid('Clave de idempotencia inválida'),
})

export type MedicalServiceInput = z.infer<typeof medicalServiceSchema>
export type PaymentInput = z.infer<typeof paymentSchema>
export type CheckoutInput = z.infer<typeof checkoutSchema>

export interface BookingPaymentIntentResult {
  success: boolean
  clientSecret?: string
  amount?: number
  currency?: string
  isTester?: boolean
  error?: string
}

export interface ProcessCheckoutResult {
  success: boolean
  data?: unknown
  message?: string
  error?: string
  stripeSessionId?: string
  stripeSessionUrl?: string
}
