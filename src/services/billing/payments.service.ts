import { createAdminClient } from '@/lib/supabase/admin'
import { getStripeClient } from '@/lib/stripe'
import { paymentSchema } from './types'
import { authenticateVet } from './billing-helpers'

/**
 * Registra la liquidación de un pago a una factura pendiente.
 * Anti Double-Spending mediante idempotencyKey.
 * Conciliación automática: marca la factura como 'paid' cuando suma >= total.
 */
export async function processPayment(data: unknown) {
  try {
    const { vetId, admin } = await authenticateVet()

    const parsed = paymentSchema.safeParse(data)
    if (!parsed.success) {
      console.warn('[processPayment] Zod validation failed:', parsed.error.issues)
      return { success: false, error: parsed.error.issues[0]?.message || 'Datos de pago inválidos' }
    }
    const validated = parsed.data

    if (typeof validated.amount !== 'number' || !Number.isFinite(validated.amount)) {
      return { success: false, error: 'Monto de pago inválido o corrupto' }
    }

    const { data: invoice, error: invErr } = await admin
      .from('invoices')
      .select('id, vet_id, total')
      .eq('id', validated.invoiceId)
      .eq('vet_id', vetId)
      .maybeSingle()

    if (invErr || !invoice) return { success: false, error: 'Factura no encontrada' }

    const { data: existing } = await admin
      .from('payments')
      .select('id, invoice_id, amount, status')
      .eq('idempotency_key', validated.idempotencyKey)
      .maybeSingle()

    if (existing) {
      console.log(`[processPayment] Retornando éxito idempotente para la clave: ${validated.idempotencyKey}`)
      return { success: true, data: existing, message: 'Pago ya procesado (idempotente)' }
    }

    const { data: newPayment, error: insertErr } = await admin
      .from('payments')
      .insert({
        invoice_id: validated.invoiceId,
        amount: validated.amount,
        payment_method: validated.paymentMethod,
        gateway_reference_id: validated.gatewayReferenceId || null,
        idempotency_key: validated.idempotencyKey,
        status: 'completed',
      })
      .select()
      .maybeSingle()

    if (insertErr) {
      if (insertErr.code === '23505') {
        const { data: concurrentPayment } = await admin
          .from('payments')
          .select()
          .eq('idempotency_key', validated.idempotencyKey)
          .single()
        return { success: true, data: concurrentPayment, message: 'Pago ya procesado (concurrente)' }
      }
      throw insertErr
    }

    // Conciliación automática en centavos
    const { data: payments, error: sumErr } = await admin
      .from('payments')
      .select('amount')
      .eq('invoice_id', validated.invoiceId)
      .eq('status', 'completed')

    if (sumErr) throw sumErr

    const totalPaidCents = (payments || []).reduce((sum, p) => sum + Math.round(Number(p.amount) * 100), 0)
    const invoiceTotalCents = Math.round(Number(invoice.total) * 100)

    if (totalPaidCents >= invoiceTotalCents) {
      const { error: updErr } = await admin
        .from('invoices')
        .update({ status: 'paid' })
        .eq('id', validated.invoiceId)
        .eq('vet_id', vetId)
      if (updErr) throw updErr
    }

    return { success: true, data: newPayment }
  } catch (err: any) {
    console.error('[processPayment] Error:', err)
    return { success: false, error: err.message || 'Error interno del servidor' }
  }
}

/**
 * Procesa el reembolso de una cita cancelada o rechazada.
 * Revisa si existe una factura pagada y pagos en estado completado,
 * invocando la API de Stripe Refunds para transacciones reales o actualizando
 * de forma atómica el estado en entorno tester.
 */
export async function processAppointmentRefund(appointmentId: string, reason?: string) {
  try {
    const admin = createAdminClient()

    // Capturar metadatos esenciales de la cita para auditar el rastro
    const { data: appt } = await admin
      .from('appointments')
      .select('id, owner_id, vet_id, is_virtual, appointment_date, appointment_time, status, cancellation_reason')
      .eq('id', appointmentId)
      .maybeSingle()

    const auditPayload = {
      appointment_id: appointmentId,
      owner_id: appt?.owner_id,
      vet_id: appt?.vet_id,
      is_virtual: appt?.is_virtual ?? false,
      scheduled_time: (appt?.appointment_date && appt?.appointment_time)
        ? `${appt.appointment_date.split('T')[0]}T${appt.appointment_time.slice(0, 5)}`
        : (appt?.appointment_date ? appt.appointment_date.split('T')[0] : null),
      cancelled_at: new Date().toISOString(),
      cancellation_reason: reason || appt?.cancellation_reason || 'Sin motivo especificado',
    }

    console.log(`[AUDIT REFUND TRACE] Appointment details:`, JSON.stringify(auditPayload))

    const { data: invoice } = await admin
      .from('invoices')
      .select('id, vet_id, status, total')
      .eq('appointment_id', appointmentId)
      .eq('status', 'paid')
      .maybeSingle()

    if (!invoice) {
      return {
        success: true,
        refunded: false,
        message: 'No hay factura pagada vinculada a esta cita.',
        audit: auditPayload,
      }
    }

    const { data: payments } = await admin
      .from('payments')
      .select('id, amount, gateway_reference_id, status')
      .eq('invoice_id', invoice.id)
      .eq('status', 'completed')

    if (!payments || payments.length === 0) {
      return {
        success: true,
        refunded: false,
        message: 'No se encontraron pagos completados.',
        audit: auditPayload,
      }
    }

    let allRefundsSuccessful = true
    let hasStripeFailure = false

    for (const payment of payments) {
      let paymentRefundSuccess = true
      const isSimulatedPayment =
        !payment.gateway_reference_id ||
        payment.gateway_reference_id === 'tester-bypass' ||
        payment.gateway_reference_id === 'test-simulated-checkout' ||
        payment.gateway_reference_id.startsWith('test-')

      if (payment.gateway_reference_id && !isSimulatedPayment) {
        try {
          const stripe = getStripeClient()
          await stripe.refunds.create(
            {
              payment_intent: payment.gateway_reference_id,
              reason: 'requested_by_customer',
            },
            {
              timeout: 8000,
            }
          )
        } catch (stErr) {
          console.error('[processAppointmentRefund] Stripe refund error or connection failed:', stErr)
          paymentRefundSuccess = false
          hasStripeFailure = true
        }
      }

      const targetPaymentStatus = paymentRefundSuccess ? 'refunded' : 'refund_failed'
      if (!paymentRefundSuccess) allRefundsSuccessful = false

      await admin
        .from('payments')
        .update({ status: targetPaymentStatus })
        .eq('id', payment.id)
    }

    const targetInvoiceStatus = allRefundsSuccessful ? 'refunded' : 'refund_failed'
    await admin
      .from('invoices')
      .update({ status: targetInvoiceStatus })
      .eq('id', invoice.id)

    if (hasStripeFailure) {
      console.warn(
        `[SUPPORT AUDIT REQUIRED] Reembolso no completado en Stripe para cita ${appointmentId}. Registro en estado 'refund_failed'. Audit payload:`,
        JSON.stringify(auditPayload)
      )
      return {
        success: false,
        refunded: false,
        status: 'refund_failed',
        message:
          'No se pudo completar el reembolso automáticamente a través de la pasarela de pagos. Requiere seguimiento de soporte.',
        audit: auditPayload,
      }
    }

    return {
      success: true,
      refunded: true,
      status: 'refunded',
      message: 'Reembolso procesado exitosamente.',
      audit: auditPayload,
    }
  } catch (err: any) {
    console.error('[processAppointmentRefund] Error:', err)
    return { success: false, error: err.message || 'Error al procesar reembolso' }
  }
}
