import type { SupabaseClient } from '@supabase/supabase-js'
import { insertNotification } from '@/lib/notifications/insert'
import { toDeterministicUuid } from '@/lib/stripe'
import { createStripeRefund } from './gateway.service'
import {
  handleChargeDispute,
  handleChargeRefunded,
  handleCheckoutExpired,
  type WebhookLifecycleObject,
} from './webhook-lifecycle.service'

export type WebhookEventObject = WebhookLifecycleObject

export interface WebhookEventPayload extends WebhookLifecycleObject {
  type?: string
  eventType?: string
  data?: {
    object?: WebhookEventObject
  }
}

export interface WebhookProcessResult {
  status: number
  body: Record<string, unknown>
}

async function handleAppointmentPaymentSucceeded(
  admin: SupabaseClient,
  appointmentId: string,
  objectData: WebhookEventObject,
  paymentIntentId?: string
): Promise<WebhookProcessResult | null> {
  const { data: existingAppt } = await admin
    .from('appointments')
    .select('id, status, vet_id, owner_id')
    .eq('id', appointmentId)
    .maybeSingle()

  const wasAlreadyConfirmed = existingAppt?.status === 'confirmed'

  if (!wasAlreadyConfirmed) {
    const { error: apptErr } = await admin
      .from('appointments')
      .update({ status: 'confirmed', updated_at: new Date().toISOString() })
      .eq('id', appointmentId)

    if (apptErr) {
      console.error('[webhooks/payments] Error al confirmar cita en BD:', apptErr.message)
      return { status: 500, body: { error: 'Error al actualizar cita en BD' } }
    }
  }

  let { data: inv } = await admin
    .from('invoices')
    .update({ status: 'paid' })
    .eq('appointment_id', appointmentId)
    .select('id')
    .maybeSingle()

  if (!inv) {
    const totalAmount = (objectData.amount_total || objectData.amount || 0) / 100
    let targetVetId = existingAppt?.vet_id || objectData.metadata?.vet_id || null

    if (!targetVetId) {
      const { data: fallbackAdmin } = await admin
        .from('profiles')
        .select('id')
        .eq('role', 'superadmin')
        .limit(1)
        .maybeSingle()
      if (fallbackAdmin) {
        targetVetId = fallbackAdmin.id
      }
    }

    if (!targetVetId) {
      console.error('[webhooks/payments] No se puede crear factura de respaldo: vet_id no disponible para cita', appointmentId)
      return { status: 400, body: { error: 'vet_id requerido para facturación' } }
    }

    const { data: newInv, error: newInvErr } = await admin
      .from('invoices')
      .insert({
        appointment_id: appointmentId,
        vet_id: targetVetId,
        status: 'paid',
        total: totalAmount,
        subtotal: totalAmount,
        tax_amount: 0,
      })
      .select('id')
      .maybeSingle()

    if (newInvErr) {
      console.error('[webhooks/payments] Error al crear factura de respaldo:', newInvErr.message)
    }
    inv = newInv
  }

  if (inv && paymentIntentId) {
    const { error: payErr } = await admin.from('payments').upsert(
      {
        invoice_id: inv.id,
        amount: (objectData.amount_total || objectData.amount || 0) / 100,
        payment_method: 'credit_card',
        gateway_reference_id: String(paymentIntentId),
        idempotency_key: toDeterministicUuid(`stripe_${paymentIntentId}`),
        status: 'completed',
      },
      { onConflict: 'idempotency_key' }
    )

    if (payErr) {
      console.error('[webhooks/payments] Error al registrar pago en BD:', payErr.message)
      return { status: 500, body: { error: 'Error al registrar pago en BD' } }
    }
  }

  if (!wasAlreadyConfirmed && existingAppt?.vet_id) {
    try {
      await insertNotification(admin, {
        recipient_id: existingAppt.vet_id,
        sender_id: existingAppt.owner_id,
        type: 'appointment_confirmed',
        title: 'Nueva cita confirmada',
        body: 'Un tutor ha completado el pago y confirmado su cita.',
        action_url: `/vet/appointments/${appointmentId}`,
        metadata: { appointment_id: appointmentId },
      })
    } catch {
      // Ignorar fallo de notificación para no bloquear el retorno 200 de Stripe
    }
  }

  return null
}

async function handlePlanPaymentSucceeded(
  admin: SupabaseClient,
  planProfileId: string,
  targetPlanId: string,
  paymentIntentId?: string
): Promise<WebhookProcessResult | null> {
  const { data: planData } = await admin
    .from('user_plans')
    .select('is_active')
    .eq('id', targetPlanId)
    .maybeSingle()

  if (!planData || !planData.is_active) {
    console.error('[webhooks/payments] Intento de asignar plan inactivo o inexistente:', targetPlanId)
    if (paymentIntentId) {
      try {
        await createStripeRefund({
          payment_intent: paymentIntentId,
          reason: 'requested_by_customer',
        })
        console.log('[webhooks/payments] Reembolso automático emitido por plan inactivo')
      } catch (refErr) {
        console.error('[webhooks/payments] [SUPPORT AUDIT REQUIRED] Error al reembolsar plan inactivo:', refErr)
      }
    }
    return { status: 200, body: { success: true, message: 'Plan inactivo ignorado y reembolsado' } }
  }

  const { error: planErr } = await admin
    .from('profiles')
    .update({ user_plan_id: targetPlanId, updated_at: new Date().toISOString() })
    .eq('id', planProfileId)

  if (planErr) {
    console.error('[webhooks/payments] Error al actualizar plan de usuario en BD:', planErr.message)
    return { status: 500, body: { error: 'Error al actualizar plan en BD' } }
  }

  return null
}

/**
 * Despacha un evento Stripe verificado hacia el dominio correspondiente (citas, tienda, planes, reembolsos o disputas).
 */
export async function processStripeWebhookEvent(
  admin: SupabaseClient,
  event: WebhookEventPayload
): Promise<WebhookProcessResult> {
  const eventType = event.type || event.eventType
  const objectData: WebhookEventObject = event.data?.object || event

  if (eventType === 'checkout.session.completed' || eventType === 'payment_intent.succeeded') {
    const appointmentId = objectData.metadata?.appointment_id || objectData.client_reference_id
    const orderId = objectData.metadata?.order_id || objectData.orderId
    const paymentIntentId = objectData.payment_intent || objectData.id

    if (appointmentId) {
      const failure = await handleAppointmentPaymentSucceeded(admin, appointmentId, objectData, paymentIntentId)
      if (failure) return failure
    }

    if (orderId) {
      const { error: orderErr } = await admin
        .from('orders')
        .update({ status: 'paid', updated_at: new Date().toISOString() })
        .eq('id', orderId)

      if (orderErr) {
        console.error('[webhooks/payments] Error al marcar orden como pagada en BD:', orderErr.message)
        return { status: 500, body: { error: 'Error al actualizar orden en BD' } }
      }
    }

    const isUserPlan = objectData.metadata?.type === 'user_plan'
    const planProfileId = objectData.metadata?.profile_id
    const targetPlanId = objectData.metadata?.plan_id

    if (isUserPlan && planProfileId && targetPlanId) {
      const planResult = await handlePlanPaymentSucceeded(admin, planProfileId, targetPlanId, paymentIntentId)
      if (planResult) return planResult
    }
  } else if (eventType === 'charge.refunded') {
    await handleChargeRefunded(admin, objectData)
  } else if (eventType === 'checkout.session.expired') {
    await handleCheckoutExpired(admin, objectData)
  } else if (eventType === 'charge.dispute.created' || eventType === 'charge.dispute.funds_withdrawn') {
    await handleChargeDispute(admin, objectData)
  }

  return {
    status: 200,
    body: { success: true, message: `Evento ${eventType} procesado con éxito` },
  }
}
