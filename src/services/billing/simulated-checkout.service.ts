import { createAdminClient } from '@/lib/supabase/admin'
import { formatDbError } from '@/lib/errors/db-error'
import type { ProcessCheckoutResult } from './types'
import {
  upsertPaidAppointmentInvoice,
  type AppointmentServiceSnapshot,
  type ExistingInvoiceSummary,
} from './invoice-drafts.service'

type AdminClient = ReturnType<typeof createAdminClient>

/**
 * Ejecuta el flujo de checkout simulado para cuentas tester autorizadas
 * o servicios gratuitos ($0), confirmando factura, pago y cita en BD.
 */
export async function executeSimulatedCheckout(
  admin: AdminClient,
  params: {
    appointmentId: string
    vetId: string
    realTotal: number
    paymentMethod?: string
    idempotencyKey: string
    servicesData: AppointmentServiceSnapshot[]
    existingInvoice: ExistingInvoiceSummary | null
  }
): Promise<ProcessCheckoutResult> {
  const { appointmentId, vetId, realTotal, paymentMethod, idempotencyKey, servicesData, existingInvoice } = params

  const invoiceResult = await upsertPaidAppointmentInvoice(admin, {
    appointmentId,
    vetId,
    realTotal,
    servicesData,
    existingInvoice,
  })

  if (!invoiceResult.success) {
    return invoiceResult
  }

  const { data: newPayment, error: payErr } = await admin
    .from('payments')
    .insert({
      invoice_id: invoiceResult.invoiceId,
      amount: realTotal,
      payment_method: paymentMethod ?? 'bypass',
      gateway_reference_id: 'test-simulated-checkout',
      idempotency_key: idempotencyKey,
      status: 'completed',
    })
    .select()
    .single()

  if (payErr) {
    console.error('[simulated-checkout] Error creating payment, rolling back:', payErr)
    await admin.from('invoices').delete().eq('id', invoiceResult.invoiceId).eq('vet_id', vetId)
    return { success: false, error: 'Error al registrar el pago' }
  }

  const apptConfirmQuery = admin
    .from('appointments')
    .update({ status: 'confirmed', updated_at: new Date().toISOString() })
    .eq('id', appointmentId)
    .eq('vet_id', vetId)

  const { data: updatedApptRows, error: apptConfirmErr } =
    typeof (apptConfirmQuery as any)?.select === 'function'
      ? await (apptConfirmQuery as any).select('id')
      : await apptConfirmQuery

  if (apptConfirmErr) {
    console.error('[simulated-checkout] Error confirming appointment:', apptConfirmErr)
    return { success: false, error: formatDbError(apptConfirmErr, 'Error al actualizar el estado de la cita') }
  }

  if (updatedApptRows && Array.isArray(updatedApptRows) && updatedApptRows.length === 0) {
    return { success: false, error: 'Cita no encontrada o no se pudo confirmar' }
  }

  return { success: true, data: newPayment, message: 'Pago simulado y cita confirmada exitosamente' }
}
