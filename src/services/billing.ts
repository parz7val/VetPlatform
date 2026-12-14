/**
 * Billing Business Logic Service — Unified Facade
 *
 * Patrón Controller-Service y Facade Arquitectónico:
 * Toda la lógica de facturación ha sido modularizada en el subdirectorio `src/services/billing/`.
 * Este archivo actúa como Facade centralizado para garantizar retrocompatibilidad absoluta
 * con los Server Actions (`src/app/actions/billing.ts`), servicios de citas y suites de pruebas.
 */

// 1. Schemas y Tipos DTO
export {
  medicalServiceSchema,
  paymentSchema,
  checkoutSchema,
  type MedicalServiceInput,
  type PaymentInput,
  type CheckoutInput,
  type BookingPaymentIntentResult,
} from './billing/types'

// 2. Catálogo Clínico de Servicios
export { upsertMedicalService } from './billing/medical-services.service'

// 3. Generación y Consulta de Facturas
export {
  generateInvoiceFromAppointment,
  getVetBillingData,
} from './billing/invoices.service'

// 4. Pagos, Idempotencia y Reembolsos
export {
  processPayment,
  processAppointmentRefund,
} from './billing/payments.service'

// 5. Checkout Adaptativo y Payment Intents
export {
  processCheckout,
  createBookingPaymentIntent,
} from './billing/checkout.service'
