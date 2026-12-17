import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  verifyStripeWebhookSignature,
  processStripeWebhookEvent,
  type WebhookEventPayload,
} from '@/services/stripe'

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text()
    const signature = req.headers.get('stripe-signature')
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET

    if (!webhookSecret) {
      console.error('[webhooks/payments] STRIPE_WEBHOOK_SECRET no configurado. Rechazando petición.')
      return NextResponse.json({ error: 'Webhook no disponible: configuración de seguridad incompleta' }, { status: 503 })
    }

    if (!signature) {
      console.error('[webhooks/payments] Petición rechazada: Falta encabezado stripe-signature')
      return NextResponse.json({ error: 'Falta la firma de autenticación del Webhook' }, { status: 401 })
    }

    if (!process.env.STRIPE_SECRET_KEY) {
      console.error('[webhooks/payments] STRIPE_SECRET_KEY no configurado en el servidor.')
      return NextResponse.json({ error: 'Configuración de pasarela de pago incompleta' }, { status: 503 })
    }

    let event: WebhookEventPayload
    try {
      event = verifyStripeWebhookSignature(rawBody, signature, webhookSecret) as unknown as WebhookEventPayload
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      console.error('[webhooks/payments] Error en la verificación de firma Stripe:', errorMessage)
      return NextResponse.json({ error: 'Firma de Webhook no válida' }, { status: 400 })
    }

    const admin = createAdminClient()
    const result = await processStripeWebhookEvent(admin, event)
    return NextResponse.json(result.body, { status: result.status })
  } catch (err: unknown) {
    console.error('[webhooks/payments] Unexpected error:', err)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}
