import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import Stripe from 'stripe'
import { insertNotification } from '@/lib/notifications/insert'
import { toDeterministicUuid } from '@/lib/stripe'

interface WebhookEventObject {
  client_reference_id?: string
  metadata?: { appointment_id?: string }
  orderId?: string
  payment_intent?: string
  charge?: string
  id?: string
  amount_total?: number
  amount?: number
  amount_refunded?: number
  refunds?: { data: { id: string, amount: number }[] }
}

interface WebhookEvent {
  type?: string
  eventType?: string
  data?: {
    object?: WebhookEventObject
  }
  client_reference_id?: string
  metadata?: { appointment_id?: string }
  orderId?: string
  payment_intent?: string
  id?: string
  amount_total?: number
  amount?: number
  amount_refunded?: number
  charge?: string
  refunds?: { data: { id: string, amount: number }[] }
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text()
    const signature = req.headers.get('stripe-signature')
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET

    let event: WebhookEvent

    // Verificación criptográfica HMAC con la librería de Stripe si webhookSecret está configurado
    if (webhookSecret) {
      if (!signature) {
        console.error('[webhooks/payments] Petición rechazada: Falta encabezado stripe-signature')
        return NextResponse.json({ error: 'Falta la firma de autenticación del Webhook' }, { status: 401 })
      }
      try {
        const stripeKey = process.env.STRIPE_SECRET_KEY
        if (!stripeKey) {
          console.error('[webhooks/payments] STRIPE_SECRET_KEY no configurado en el servidor.')
          return NextResponse.json({ error: 'Configuración de pasarela de pago incompleta' }, { status: 503 })
        }
        const stripe = new Stripe(stripeKey)
        event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret) as unknown as WebhookEvent
      } catch (err: unknown) {
        const errorMessage = err instanceof Error ? err.message : String(err)
        console.error('[webhooks/payments] Error en la verificación de firma Stripe:', errorMessage)
        return NextResponse.json({ error: 'Firma de Webhook no válida' }, { status: 400 })
      }
    } else {
      console.error('[webhooks/payments] STRIPE_WEBHOOK_SECRET no configurado. Rechazando petición.')
      return NextResponse.json({ error: 'Webhook no disponible: configuración de seguridad incompleta' }, { status: 503 })
    }

    const eventType = event.type || event.eventType
    const objectData = event.data?.object || event
    const admin = createAdminClient()

    if (eventType === 'checkout.session.completed' || eventType === 'payment_intent.succeeded') {
      const payload = objectData as Record<string, unknown> & {
        metadata?: Record<string, string>
        client_reference_id?: string
        orderId?: string
        payment_intent?: string
        id?: string
      }
      const appointmentId = payload?.metadata?.appointment_id || payload?.client_reference_id
      const orderId = payload?.metadata?.order_id || payload?.orderId
      const paymentIntentId = payload?.payment_intent || payload?.id

      // A. Si es una Cita Veterinaria
      if (appointmentId) {
        // 1. Obtener estado previo de la cita para idempotencia y trazabilidad
        const { data: existingAppt } = await admin
          .from('appointments')
          .select('id, status, vet_id, owner_id')
          .eq('id', appointmentId)
          .maybeSingle()

        const wasAlreadyConfirmed = existingAppt?.status === 'confirmed'

        // Confirmar la cita si aún no lo está
        if (!wasAlreadyConfirmed) {
          const { error: apptErr } = await admin
            .from('appointments')
            .update({ status: 'confirmed', updated_at: new Date().toISOString() })
            .eq('id', appointmentId)

          if (apptErr) {
            console.error('[webhooks/payments] Error al confirmar cita en BD:', apptErr.message)
            return NextResponse.json({ error: 'Error al actualizar cita en BD' }, { status: 500 })
          }
        }

        // 2. Marcar factura como paid o crearla si no existe
        let { data: inv } = await admin
          .from('invoices')
          .update({ status: 'paid' })
          .eq('appointment_id', appointmentId)
          .select('id')
          .maybeSingle()

        if (!inv) {
          // Si no existía factura previa, crearla para no perder la trazabilidad del pago
          const totalAmount = (objectData.amount_total || objectData.amount || 0) / 100
          let targetVetId = existingAppt?.vet_id || (payload?.metadata?.vet_id as string | undefined) || null
          
          if (!targetVetId) {
            const { data: fallbackAdmin } = await admin.from('profiles').select('id').eq('role', 'superadmin').limit(1).maybeSingle();
            if (fallbackAdmin) {
              targetVetId = fallbackAdmin.id;
            }
          }

          if (targetVetId) {
            const { data: newInv, error: newInvErr } = await admin.from('invoices').insert({
              appointment_id: appointmentId,
              vet_id: targetVetId,
              status: 'paid',
              total: totalAmount,
              subtotal: totalAmount,
              tax_amount: 0
            }).select('id').maybeSingle()
            if (newInvErr) {
              console.error('[webhooks/payments] Error al crear factura de respaldo:', newInvErr.message)
            }
            inv = newInv
          } else {
            console.error('[webhooks/payments] No se puede crear factura de respaldo: vet_id no disponible para cita', appointmentId)
            return NextResponse.json({ error: 'vet_id requerido para facturación' }, { status: 400 })
          }
        }

        if (inv && paymentIntentId) {
          // 3. Registrar o actualizar el pago
          const { error: payErr } = await admin.from('payments').upsert({
            invoice_id: inv.id,
            amount: (objectData.amount_total || objectData.amount || 0) / 100,
            payment_method: 'credit_card',
            gateway_reference_id: String(paymentIntentId),
            idempotency_key: toDeterministicUuid(`stripe_${paymentIntentId}`),
            status: 'completed'
          }, { onConflict: 'idempotency_key' })

          if (payErr) {
            console.error('[webhooks/payments] Error al registrar pago en BD:', payErr.message)
            return NextResponse.json({ error: 'Error al registrar pago en BD' }, { status: 500 })
          }
        }

        // 4. Notificar al veterinario solo en la primera confirmación (idempotente)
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
      }

      // B. Si es una Orden de la Tienda
      if (orderId) {
        const { error: orderErr } = await admin
          .from('orders')
          .update({ status: 'paid', updated_at: new Date().toISOString() })
          .eq('id', orderId)

        if (orderErr) {
          console.error('[webhooks/payments] Error al marcar orden como pagada en BD:', orderErr.message)
          return NextResponse.json({ error: 'Error al actualizar orden en BD' }, { status: 500 })
        }
      }

      // C. Si es una Suscripción a Plan de Salud (user_plan)
      const isUserPlan = payload?.metadata?.type === 'user_plan'
      const planProfileId = payload?.metadata?.profile_id
      const targetPlanId = payload?.metadata?.plan_id

      if (isUserPlan && planProfileId && targetPlanId) {
        const { data: planData } = await admin
          .from('user_plans')
          .select('is_active')
          .eq('id', targetPlanId)
          .maybeSingle()

        if (!planData || !planData.is_active) {
          console.error('[webhooks/payments] Intento de asignar plan inactivo o inexistente:', targetPlanId)
          if (paymentIntentId) {
            try {
              const stripeObj = new Stripe(process.env.STRIPE_SECRET_KEY as string)
              await stripeObj.refunds.create({
                payment_intent: paymentIntentId,
                reason: 'requested_by_customer'
              })
              console.log('[webhooks/payments] Reembolso automático emitido por plan inactivo')
            } catch (refErr) {
              console.error('[webhooks/payments] [SUPPORT AUDIT REQUIRED] Error al reembolsar plan inactivo:', refErr)
            }
          }
          return NextResponse.json({ success: true, message: 'Plan inactivo ignorado y reembolsado' })
        }

        const { error: planErr } = await admin
          .from('profiles')
          .update({ user_plan_id: targetPlanId, updated_at: new Date().toISOString() })
          .eq('id', planProfileId)

        if (planErr) {
          console.error('[webhooks/payments] Error al actualizar plan de usuario en BD:', planErr.message)
          return NextResponse.json({ error: 'Error al actualizar plan en BD' }, { status: 500 })
        }
      }
    } else if (eventType === 'charge.refunded') {
      const paymentIntentId = objectData?.payment_intent || objectData?.id
      const amountRefunded = (objectData?.amount_refunded || 0) / 100
      const totalAmount = (objectData?.amount || 0) / 100
      const isPartial = amountRefunded > 0 && amountRefunded < totalAmount

      if (paymentIntentId) {
        const { data: originalPay } = await admin
          .from('payments')
          .select('id, invoice_id, amount, payment_method')
          .eq('gateway_reference_id', paymentIntentId)
          .maybeSingle()

        if (originalPay) {
          const refundsData = objectData?.refunds?.data || []
          
          for (const refund of refundsData) {
            await admin.from('payments').upsert({
              invoice_id: originalPay.invoice_id,
              amount: refund.amount / 100,
              payment_method: originalPay.payment_method,
              gateway_reference_id: refund.id,
              idempotency_key: toDeterministicUuid(`stripe_refund_${refund.id}`),
              status: 'refunded'
            }, { onConflict: 'idempotency_key' })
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

            const { data: inv } = await admin.from('invoices').select('appointment_id, order_id').eq('id', originalPay.invoice_id).maybeSingle()
            if (inv?.appointment_id) {
              await admin.from('appointments').update({ status: 'cancelled' }).eq('id', inv.appointment_id).in('status', ['pending', 'confirmed'])
            }
            if (inv?.order_id) {
              await admin.from('orders').update({ status: 'cancelled' }).eq('id', inv.order_id).in('status', ['pending', 'paid'])
            }
          }
        }
      }
    } else if (eventType === 'checkout.session.expired') {
      const payload = objectData as Record<string, unknown> & { metadata?: Record<string, string> }
      const appointmentId = payload?.metadata?.appointment_id || payload?.client_reference_id
      const orderId = payload?.metadata?.order_id || payload?.orderId
      
      if (appointmentId) {
        await admin.from('appointments').update({ status: 'expired' }).eq('id', appointmentId).eq('status', 'pending')
        await admin.from('invoices').update({ status: 'cancelled' }).eq('appointment_id', appointmentId).eq('status', 'pending')
      }
      if (orderId) {
        await admin.from('orders').update({ status: 'cancelled' }).eq('id', orderId).eq('status', 'pending')
      }
    } else if (eventType === 'charge.dispute.created' || eventType === 'charge.dispute.funds_withdrawn') {
      const paymentIntentId = objectData?.payment_intent || objectData?.charge
      if (paymentIntentId) {
        const { data: pay } = await admin
          .from('payments')
          .update({ status: 'failed' })
          .eq('gateway_reference_id', String(paymentIntentId))
          .select('invoice_id')
          .maybeSingle()

        if (pay?.invoice_id) {
          await admin.from('invoices').update({ status: 'cancelled' }).eq('id', pay.invoice_id)
          const { data: inv } = await admin.from('invoices').select('appointment_id, order_id').eq('id', pay.invoice_id).maybeSingle()
          if (inv?.appointment_id) {
            await admin.from('appointments').update({ status: 'cancelled' }).eq('id', inv.appointment_id).in('status', ['pending', 'confirmed'])
          }
          if (inv?.order_id) {
            await admin.from('orders').update({ status: 'cancelled' }).eq('id', inv.order_id).in('status', ['pending', 'paid'])
          }
        }
      }
    }

    return NextResponse.json({ success: true, message: `Evento ${eventType} procesado con éxito` })
  } catch (err: unknown) {
    console.error('[webhooks/payments] Unexpected error:', err)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}
