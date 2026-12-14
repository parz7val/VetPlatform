'use server'

/**
 * Billing — Thin Controller (Server Action)
 *
 * Patrón Controller-Service:
 *  - Esta capa SOLO autentica, llama al servicio y ejecuta revalidatePath.
 *  - Toda la lógica de negocio reside en src/services/billing.ts.
 *  - Los consumidores (componentes React) NO necesitan cambiar sus imports.
 */
import { revalidatePath } from 'next/cache'
import { checkActionRateLimit } from '@/lib/rate-limit-action'
import {
  upsertMedicalService       as svcUpsertMedicalService,
  generateInvoiceFromAppointment as svcGenerateInvoice,
  processPayment             as svcProcessPayment,
  processCheckout            as svcProcessCheckout,
  getVetBillingData          as svcGetVetBillingData,
  createBookingPaymentIntent as svcCreateBookingPaymentIntent,
} from '@/services/billing'
import type {
  MedicalServiceInput,
  PaymentInput,
  CheckoutInput,
} from '@/services/billing'

const RATE_LIMIT_ERROR: any = { success: false, error: 'Límite de peticiones excedido. Espera un momento antes de reintentar.' }

export async function upsertMedicalService(data: MedicalServiceInput | unknown) {
  if (!(await checkActionRateLimit('upsertMedicalService'))) return RATE_LIMIT_ERROR

  const result = await svcUpsertMedicalService(data)
  if (result.success) {
    const id = (result.data as any)?.id
    revalidatePath('/vet/servicios')
    revalidatePath('/vet/servicios/nuevo')
    if (id) revalidatePath(`/vet/servicios/${id}/editar`)
  }
  return result
}

export async function generateInvoiceFromAppointment(appointmentId: string) {
  // PAY-SEC-11: Strict rate limit for appointment invoicing
  if (!(await checkActionRateLimit('generateInvoice', 5, 60))) return RATE_LIMIT_ERROR

  const result = await svcGenerateInvoice(appointmentId)
  if (result.success) {
    revalidatePath('/vet/facturacion')
  }
  return result
}

export async function processPayment(data: PaymentInput | unknown) {
  if (!(await checkActionRateLimit('processPayment'))) return RATE_LIMIT_ERROR

  const result = await svcProcessPayment(data)
  if (result.success) {
    revalidatePath('/vet/facturacion')
  }
  return result
}

export async function processCheckout(data: CheckoutInput | unknown) {
  // PAY-SEC-11: Strict rate limit for appointment checkout
  if (!(await checkActionRateLimit('processCheckout', 5, 60))) return RATE_LIMIT_ERROR

  const result = await svcProcessCheckout(data)
  if (result.success) {
    revalidatePath('/owner/appointments')
  }
  return result
}

export async function getVetBillingData(vetId: string) {
  if (!(await checkActionRateLimit('getVetBillingData', 20, 60))) return RATE_LIMIT_ERROR

  return svcGetVetBillingData(vetId)
}

export async function getBookingPaymentIntentAction(appointmentId: string) {
  // PAY-SEC-11: Strict rate limit for appointment Server Actions
  if (!(await checkActionRateLimit('getBookingPaymentIntent', 5, 60))) return RATE_LIMIT_ERROR

  return svcCreateBookingPaymentIntent(appointmentId)
}
