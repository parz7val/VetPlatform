import type { SupabaseClient } from '@supabase/supabase-js'
import { toDeterministicUuid } from '@/lib/stripe'

export interface WebhookLifecycleObject {
  client_reference_id?: string
  metadata?: Record<string, string>
  orderId?: string
  payment_intent?: string
  charge?: string
  id?: string
  amount_total?: number
  amount?: number
  amount_refunded?: number
  refunds?: { data: { id: string; amount: number }[] }
}

/**
 * Procesa reembolsos totales o parciales sincronizando `payments`, `invoices`, `appointments` y `orders`.
 */
export async function handleChargeRefunded(
  admin: SupabaseClient,
  objectData: WebhookLifecycleObject
): Promise<void> {
  const paymentIntentId = objectData?.payment_intent || objectData?.id
  const amountRefunded = (objectData?.amount_refunded || 0) / 100
  const totalAmount = (objectData?.amount || 0) / 100
  const isPartial = amountRefunded > 0 && amountRefunded < totalAmount

  if (!paymentIntentId) return

  const { data: originalPay } = await admin
    .from('payments')
    .select('id, invoice_id, amount, payment_method')
    .eq('gateway_reference_id', paymentIntentId)
    .maybeSingle()

  if (!originalPay) return

  const refundsData = objectData?.refunds?.data || []
  for (const refund of refundsData) {
    await admin.from('payments').upsert(
      {
        invoice_id: originalPay.invoice_id,
        amount: refund.amount / 100,
        payment_method: originalPay.payment_method,
        gateway_reference_id: refund.id,
        idempotency_key: toDeterministicUuid(`stripe_refund_${refund.id}`),
        status: 'refunded',
      },
      { onConflict: 'idempotency_key' }
    )
  }

  if (!isPartial && originalPay.invoice_id) {
    await admin.from('payments').update({ status: 'refunded' }).eq('id', originalPay.id)
    const { error: invErr } = await admin
      .from('invoices')
      .update({ status: 'cancelled' })
      .eq('id', originalPay.invoice_id)

    if (invErr) {
      console.error('[webhooks/payments] Error al actualizar estado de factura a cancelled:', invErr.message)
    }

    const { data: inv } = await admin
      .from('invoices')
      .select('appointment_id, order_id')
      .eq('id', originalPay.invoice_id)
      .maybeSingle()

    if (inv?.appointment_id) {
      await admin.from('appointments').update({ status: 'cancelled' }).eq('id', inv.appointment_id).in('status', ['pending', 'confirmed'])
    }
    if (inv?.order_id) {
      await admin.from('orders').update({ status: 'cancelled' }).eq('id', inv.order_id).in('status', ['pending', 'paid'])
    }
  }
}

/**
 * Marca citas u órdenes pendientes como expiradas/canceladas al vencer la sesión de Checkout.
 */
export async function handleCheckoutExpired(
  admin: SupabaseClient,
  objectData: WebhookLifecycleObject
): Promise<void> {
  const appointmentId = objectData?.metadata?.appointment_id || objectData?.client_reference_id
  const orderId = objectData?.metadata?.order_id || objectData?.orderId

  if (appointmentId) {
    await admin.from('appointments').update({ status: 'expired' }).eq('id', appointmentId).eq('status', 'pending')
    await admin.from('invoices').update({ status: 'cancelled' }).eq('appointment_id', appointmentId).eq('status', 'pending')
  }
  if (orderId) {
    await admin.from('orders').update({ status: 'cancelled' }).eq('id', orderId).eq('status', 'pending')
  }
}

/**
 * Revierte pago, factura y cita/orden ante una disputa o contracargo de Stripe.
 */
export async function handleChargeDispute(
  admin: SupabaseClient,
  objectData: WebhookLifecycleObject
): Promise<void> {
  const paymentIntentId = objectData?.payment_intent || objectData?.charge
  if (!paymentIntentId) return

  const { data: pay } = await admin
    .from('payments')
    .update({ status: 'failed' })
    .eq('gateway_reference_id', String(paymentIntentId))
    .select('invoice_id')
    .maybeSingle()

  if (pay?.invoice_id) {
    await admin.from('invoices').update({ status: 'cancelled' }).eq('id', pay.invoice_id)
    const { data: inv } = await admin
      .from('invoices')
      .select('appointment_id, order_id')
      .eq('id', pay.invoice_id)
      .maybeSingle()

    if (inv?.appointment_id) {
      await admin.from('appointments').update({ status: 'cancelled' }).eq('id', inv.appointment_id).in('status', ['pending', 'confirmed'])
    }
    if (inv?.order_id) {
      await admin.from('orders').update({ status: 'cancelled' }).eq('id', inv.order_id).in('status', ['pending', 'paid'])
    }
  }
}
