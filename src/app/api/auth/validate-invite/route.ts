import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getClientIp } from '@/lib/ip'
import { timingSafeEqual } from 'crypto'

function safeComparePin(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  return timingSafeEqual(bufA, bufB)
}

export async function GET(req: NextRequest) {
  const ip = getClientIp(req)
  const admin = createAdminClient()
  const rateLimitKey = `invite_val:${ip}`

  const { data: isBlocked, error: rlError } = await admin.rpc('check_rate_limit', {
    p_key: rateLimitKey,
    max_points: 10,
    window_minutes: 15
  })

  if (rlError) {
    console.error('[validate-invite] rate limit RPC error:', rlError)
  } else if (isBlocked) {
    return NextResponse.json(
      { error: 'Demasiados intentos. Espera 15 minutos.' },
      { status: 429 }
    )
  }

  const token = req.nextUrl.searchParams.get('token')
  if (!token) return NextResponse.json({ error: 'Token requerido' }, { status: 400 })

  const { data: inv } = await admin
    .from('invitations')
    .select('id, email, role, expires_at, used_at, pet_id, pet_ids, pin_code, pets(name)')
    .eq('token', token)
    .is('used_at', null)
    .gt('expires_at', new Date().toISOString())
    .single()

  if (!inv) return NextResponse.json({ error: 'Invitación inválida o expirada' }, { status: 404 })

  // Validar PIN (solo si la invitación lo tiene — las legacy sin PIN pasan directo)
  const pin = req.nextUrl.searchParams.get('pin')
  if (inv.pin_code) {
    if (!pin) {
      return NextResponse.json({ error: 'Código requerido', requiresPin: true }, { status: 401 })
    }
    if (!safeComparePin(String(pin).trim(), String(inv.pin_code).trim())) {
      return NextResponse.json({ error: 'Código incorrecto', requiresPin: true }, { status: 401 })
    }
  }

  // Detect if this email already has an account so the UI can show login vs register
  const { data: existing } = await admin
    .from('profiles')
    .select('id')
    .eq('email', inv.email)
    .maybeSingle()

  // Omitir pin_code de la respuesta
  const { pin_code: _pinCode, ...invPublic } = inv
  void _pinCode
  return NextResponse.json({ invitation: invPublic, userExists: !!existing })
}

