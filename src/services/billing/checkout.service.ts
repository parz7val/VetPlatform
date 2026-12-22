import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getUserAndProfile } from '@/lib/server-cache'
import { getPlatformCurrency } from '@/lib/utils/currency'
import { createStripeCheckoutSession, createStripePaymentIntent } from '@/services/stripe'
import { checkoutSchema, type BookingPaymentIntentResult, type ProcessCheckoutResult } from './types'
import { calculateAppointmentSnapshotTotal } from './billing-helpers'
import {
  ensurePendingAppointmentInvoice,
  findAppointmentInvoice,
  rollbackPendingInvoice,
  type AppointmentServiceSnapshot,
} from './invoice-drafts.service'
import { executeSimulatedCheckout } from './simulated-checkout.service'

/**
 * Procesamiento adaptativo de checkout:
 *  - Tester (is_tester=true) o cita gratuita: bypass Stripe, marca pago como 'paid' directamente.
 *  - Producción: crea Checkout Session vía `@/services/stripe` con timeout y rollback automático.
 *
 * CRÍTICO: el monto SIEMPRE se recalcula desde DB (snapshot), nunca del cliente.
 */
export async function processCheckout(data: unknown): Promise<ProcessCheckoutResult> {
  try {
    const { user, profile } = await getUserAndProfile()
    if (!user || !profile) return { success: false, error: 'No autorizado' }

    const parsed = checkoutSchema.safeParse(data)
    if (!parsed.success) {
      console.warn('[processCheckout] Zod validation failed:', parsed.error.issues)
      return { success: false, error: 'Datos de checkout inválidos' }
    }
    const validated = parsed.data

    const admin = createAdminClient?.() || (await createClient())

    // Anti Double-Spending
    const { data: existingPayment } = await admin
      .from('payments')
      .select('id, invoice_id, amount, status')
      .eq('idempotency_key', validated.idempotencyKey)
      .maybeSingle()

    if (existingPayment) {
      console.log(`[processCheckout] Retornando éxito idempotente para la clave: ${validated.idempotencyKey}`)
      return { success: true, data: existingPayment, message: 'Pago ya procesado (idempotente)' }
    }

    const { data: appt, error: apptErr } = await admin
      .from('appointments')
      .select('id, vet_id, owner_id')
      .eq('id', validated.appointmentId)
      .maybeSingle()

    if (apptErr || !appt) return { success: false, error: 'Cita no encontrada' }
    const isOwner = appt.owner_id === profile.id || appt.owner_id === user.id || profile.role === 'superadmin'
    if (!isOwner) return { success: false, error: 'Acceso denegado: esta cita pertenece a otro tutor' }
    if (!appt.vet_id) return { success: false, error: 'Debe haber un veterinario asignado para facturar' }

    // Recalcular monto real server-side y verificar validez del servicio (Anti-Tampering)
    const { data: servicesData, error: srvErr } = await admin
      .from('appointment_services')
      .select('price_snapshot, medical_services(name, is_active)')
      .eq('appointment_id', appt.id)

    if (srvErr || !servicesData || servicesData.length === 0) {
      return { success: false, error: 'No se encontraron servicios para facturar en esta cita' }
    }

    const typedServices = servicesData as unknown as AppointmentServiceSnapshot[]
    const inactiveService = typedServices.find((s) => s.medical_services?.is_active === false)
    if (inactiveService) {
      return {
        success: false,
        error: `El servicio '${inactiveService.medical_services?.name || 'clínico'}' ya no está activo en el catálogo del veterinario. No se puede procesar el pago.`,
      }
    }

    const { realTotalCents, realTotal } = calculateAppointmentSnapshotTotal(typedServices)

    if (typeof validated.amount === 'number' && Math.abs(validated.amount - realTotal) > 0.01) {
      console.error(
        `[SECURITY AUDIT] Intento de manipulación de precio en checkout. Tutor: ${profile.id}, Cita: ${appt.id}. Intentó pagar: $${validated.amount}, Real: $${realTotal}`
      )
    }

    const isTesterUser = profile.is_tester === true || profile.role === 'superadmin'
    const isBypassRequested = isTesterUser && (validated.paymentMethod === 'bypass' || validated.paymentMethod === 'tester')
    const isSafeSimulatedCheckout = (isTesterUser && (isBypassRequested || profile.is_tester === true)) || realTotalCents === 0

    if (!isTesterUser && realTotalCents > 0) {
      if (validated.paymentMethod === 'bypass' || validated.paymentMethod === 'tester') {
        console.error(`[SECURITY AUDIT] Intento no autorizado de pago de prueba por usuario real ${profile.id} en cita ${appt.id}`)
        return {
          success: false,
          error: 'Método de pago no autorizado. Los pagos simulados están reservados para cuentas tester autorizadas.',
        }
      }
    }

    const existingInvoice = await findAppointmentInvoice(admin, appt.id)

    if (isSafeSimulatedCheckout) {
      return executeSimulatedCheckout(admin, {
        appointmentId: appt.id,
        vetId: appt.vet_id,
        realTotal,
        paymentMethod: validated.paymentMethod,
        idempotencyKey: validated.idempotencyKey,
        servicesData: typedServices,
        existingInvoice,
      })
    }

    // Camino Producción (Stripe Checkout Session)
    const newlyCreatedPendingInvoiceId = await ensurePendingAppointmentInvoice(admin, {
      appointmentId: appt.id,
      vetId: appt.vet_id,
      realTotal,
      servicesData: typedServices,
      existingInvoice,
    })

    try {
      const expiresAt = Math.floor(Date.now() / 1000) + 30 * 60
      const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
      const session = await createStripeCheckoutSession(
        {
          line_items: [
            {
              price_data: {
                currency: getPlatformCurrency().toLowerCase(),
                product_data: { name: 'Atención Médica Veterinaria' },
                unit_amount: realTotalCents,
              },
              quantity: 1,
            },
          ],
          mode: 'payment',
          expires_at: expiresAt,
          success_url: `${baseUrl}/owner/appointments?new=true&session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${baseUrl}/owner/appointments?cancelled=true`,
          client_reference_id: appt.id,
        },
        { timeout: 8000 }
      )

      if (!session.url) {
        console.error('[processCheckout] Stripe Checkout session created without URL')
        return { success: false, error: 'La pasarela de pagos no devolvió una URL válida' }
      }

      return { success: true, stripeSessionId: session.id, stripeSessionUrl: session.url }
    } catch (fetchErr: any) {
      console.error('[processCheckout] Stripe connection failed or timed out:', fetchErr)
      await rollbackPendingInvoice(admin, newlyCreatedPendingInvoiceId)
      return { success: false, error: 'Error de red o timeout al conectar con la pasarela de pagos' }
    }
  } catch (err: any) {
    console.error('[processCheckout] Error:', err)
    return { success: false, error: err.message || 'Error interno del servidor' }
  }
}

/**
 * Crea un Stripe PaymentIntent para el flujo Embedded Elements (Flujo B).
 * Autentica al owner, verifica posesión de la cita (Anti-BOLA),
 * recalcula el monto server-side (Anti-Tampering) y retorna el client_secret.
 */
export async function createBookingPaymentIntent(appointmentId: string): Promise<BookingPaymentIntentResult> {
  try {
    const { user, profile } = await getUserAndProfile()
    if (!user || !profile) return { success: false, error: 'No autorizado' }

    if (!appointmentId || typeof appointmentId !== 'string') {
      return { success: false, error: 'ID de cita inválido' }
    }

    const admin = createAdminClient()

    // Anti-BOLA: verificar que la cita pertenece al owner autenticado
    const { data: appt, error: apptErr } = await admin
      .from('appointments')
      .select('id, vet_id, owner_id, status')
      .eq('id', appointmentId)
      .eq('owner_id', profile.id)
      .maybeSingle()

    if (apptErr) {
      console.error('[createBookingPaymentIntent] DB error fetching appointment:', apptErr.message)
      return { success: false, error: 'Error al verificar la cita' }
    }
    if (!appt) return { success: false, error: 'Cita no encontrada o no autorizada' }
    if (!appt.vet_id) return { success: false, error: 'Debe haber un veterinario asignado para procesar el pago' }

    // Recalcular monto real server-side (Anti-Tampering)
    const { data: servicesData, error: srvErr } = await admin
      .from('appointment_services')
      .select('price_snapshot, medical_services(name, is_active)')
      .eq('appointment_id', appt.id)

    if (srvErr) {
      console.error('[createBookingPaymentIntent] DB error fetching services:', srvErr.message)
      return { success: false, error: 'Error al obtener servicios de la cita' }
    }
    if (!servicesData || servicesData.length === 0) {
      return { success: false, error: 'No se encontraron servicios para facturar en esta cita' }
    }

    const typedServices = servicesData as unknown as AppointmentServiceSnapshot[]
    const inactiveService = typedServices.find((s) => s.medical_services?.is_active === false)
    if (inactiveService) {
      return {
        success: false,
        error: `El servicio '${inactiveService.medical_services?.name || 'clínico'}' ya no está activo. No se puede procesar el pago.`,
      }
    }

    const { realTotalCents, realTotal } = calculateAppointmentSnapshotTotal(typedServices)
    const existingInvoice = await findAppointmentInvoice(admin, appt.id)

    const newlyCreatedPendingInvoiceId = await ensurePendingAppointmentInvoice(admin, {
      appointmentId: appt.id,
      vetId: appt.vet_id,
      realTotal,
      servicesData: typedServices,
      existingInvoice,
      syncExistingPendingTotal: true,
    })

    const isTesterUser = profile.is_tester === true || profile.role === 'superadmin'
    if (isTesterUser || realTotalCents === 0) {
      return { success: true, isTester: true, amount: realTotal, currency: 'eur' }
    }

    let paymentIntent
    try {
      paymentIntent = await createStripePaymentIntent(
        {
          amount: realTotalCents,
          currency: (process.env.STRIPE_CURRENCY ?? 'eur').toLowerCase(),
          automatic_payment_methods: { enabled: true },
          metadata: {
            appointment_id: appt.id,
            owner_id: profile.id,
            vet_id: appt.vet_id,
          },
        },
        { timeout: 8000 }
      )
    } catch (stripeErr: any) {
      console.error('[createBookingPaymentIntent] Stripe error:', stripeErr.message)
      await rollbackPendingInvoice(admin, newlyCreatedPendingInvoiceId)
      return { success: false, error: 'Error de red o timeout al conectar con Stripe' }
    }

    if (!paymentIntent.client_secret) {
      console.error('[createBookingPaymentIntent] PaymentIntent created without client_secret')
      return { success: false, error: 'Error interno al preparar el pago' }
    }

    return {
      success: true,
      clientSecret: paymentIntent.client_secret,
      amount: realTotal,
      currency: paymentIntent.currency,
      isTester: false,
    }
  } catch (err: any) {
    console.error('[createBookingPaymentIntent] Error:', err.message)
    return { success: false, error: 'Error al inicializar la sesión de pago' }
  }
}
