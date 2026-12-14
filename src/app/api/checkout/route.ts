import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { checkRateLimit } from '@/lib/redis'
import { getClientIp } from '@/lib/ip'
import {
  processStoreCheckout,
  createStorePaymentIntent,
  confirmStorePayment,
} from '@/services/owner/checkout.service'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const admin = createAdminClient()

  // 1. Validar el perfil del usuario (Anti-BOLA)
  const { data: profile } = await admin
    .from('profiles')
    .select('id')
    .eq('user_id', user.id)
    .single()

  if (!profile) {
    return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 404 })
  }

  // 2. Control de frecuencia (Rate Limit L2 por perfil e IP)
  const ip = getClientIp(req)
  const rateCheck = await checkRateLimit({
    ip,
    email: `checkout:${profile.id}`,
    maxRequests: 5,
    windowSeconds: 60,
  })

  if (rateCheck.blocked) {
    return NextResponse.json(
      { error: 'Límite de transacciones excedido. Espera un momento antes de reintentar.' },
      { status: 429 }
    )
  }

  let body: Record<string, unknown>
  try {
    body = await req.json().catch(() => ({}))
  } catch {
    return NextResponse.json({ error: 'Cuerpo de petición inválido' }, { status: 400 })
  }

  // 3. Despacho según la acción solicitada
  const action = typeof body?.action === 'string' ? body.action : null

  // A. Creación de sesión / Intent de pago con Stripe
  if (action === 'intent') {
    const result = await createStorePaymentIntent(profile.id, body)
    if (!result.success) {
      const statusCode = getErrorStatusCode(result.code)
      return NextResponse.json(result, { status: statusCode })
    }

    return NextResponse.json({
      success: true,
      clientSecret: result.data.clientSecret,
      paymentIntentId: result.data.paymentIntentId,
      total: result.data.total,
      subtotal: result.data.subtotal,
      shippingFee: result.data.shippingFee,
    })
  }

  // B. Confirmación de pago verificado por Stripe
  if (action === 'confirm' || (typeof body?.paymentIntentId === 'string' && body.paymentIntentId.length > 0)) {
    const result = await confirmStorePayment(profile.id, body)
    if (!result.success) {
      const statusCode = getErrorStatusCode(result.code)
      return NextResponse.json(result, { status: statusCode })
    }

    return NextResponse.json({
      success: true,
      orderId: result.data.orderId,
      total: result.data.total,
      subtotal: result.data.subtotal,
      shippingFee: result.data.shippingFee,
    })
  }

  // C. Modo síncrono estándar (Legacy / Tests unitarios / Tester Bypass)
  const result = await processStoreCheckout(profile.id, body)

  if (!result.success) {
    const statusCode = getErrorStatusCode(result.code)
    return NextResponse.json({
      success: false,
      code: result.code,
      error: result.error,
      details: result.details,
    }, { status: statusCode })
  }

  return NextResponse.json({
    success: true,
    orderId: result.data.orderId,
    total: result.data.total,
    subtotal: result.data.subtotal,
    shippingFee: result.data.shippingFee,
  })
}

function getErrorStatusCode(code: string): number {
  switch (code) {
    case 'PRODUCTS_NOT_FOUND':
    case 'PROFILE_NOT_FOUND':
      return 404
    case 'ADDRESS_REQUIRED':
      return 422
    case 'INSUFFICIENT_STOCK':
    case 'PAYMENT_UNCONFIRMED':
      return 409
    case 'TRANSACTION_FAILED':
      return 500
    default:
      return 400
  }
}
