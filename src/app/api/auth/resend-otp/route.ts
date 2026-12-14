import { NextRequest, NextResponse } from 'next/server'
import { sendOtpEmail } from '@/lib/email'
import { generateCode, createOtpToken, decodeOtpToken } from '@/lib/otp'
import { checkRateLimit } from '@/lib/redis'
import { createAdminClient } from '@/lib/supabase/admin'
import crypto from 'crypto'
import { getClientIp } from '@/lib/ip'

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get('pf_otp')?.value
    const body = await req.json().catch(() => ({}))
    const bodyEmail = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : null

    let userId: string
    let email: string
    let name: string

    if (token) {
      const decoded = decodeOtpToken(token)
      if (!decoded) {
        return NextResponse.json({ error: 'Sesión inválida.' }, { status: 400 })
      }
      userId = decoded.userId
      email = decoded.email
      name = decoded.name
    } else if (bodyEmail) {
      // Fallback: Rescatar verificación si la cookie pf_otp expiró
      const admin = createAdminClient()
      const { data: isVerified } = await admin.rpc('check_user_email_verified', { p_email: bodyEmail })
      if (isVerified) {
        return NextResponse.json({ error: 'Tu cuenta ya está verificada. Inicia sesión.' }, { status: 400 })
      }

      const { data: profile } = await admin
        .from('profiles')
        .select('user_id, full_name')
        .eq('email', bodyEmail)
        .maybeSingle()

      if (!profile?.user_id) {
        return NextResponse.json({ error: 'Sesión expirada. Regístrate de nuevo.' }, { status: 400 })
      }

      userId = profile.user_id
      email = bodyEmail
      name = profile.full_name || ''
    } else {
      return NextResponse.json({ error: 'Sesión expirada. Regístrate de nuevo.' }, { status: 400 })
    }

    const ip = getClientIp(req)
      ?? req.headers.get('x-real-ip')
      ?? '127.0.0.1'

    // ── Escudo Perimetral: Rate Limiting (Fail-Open, máx 3 reenvíos / 15 min) ──
    const rl = await checkRateLimit({
      ip,
      email,
      maxRequests: 3,
      windowSeconds: 900,
    })
    if (rl.blocked) {
      return NextResponse.json({ error: 'Demasiados intentos. Intenta más tarde.' }, { status: 429 })
    }
    // ─────────────────────────────────────────────────────────────────────────

    const code = generateCode()
    const attempt_id = crypto.randomUUID()
    const newToken = createOtpToken(userId, email, name, code, attempt_id)

    const { error: emailError } = await sendOtpEmail({
      to: email,
      name,
      code,
    })

    if (emailError) {
      console.error('[resend-otp] sendOtpEmail error:', emailError)
      return NextResponse.json({ error: 'Error al enviar el email.' }, { status: 500 })
    }

    const res = NextResponse.json({ success: true, attempt_id })
    res.cookies.set('pf_otp', newToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 15 * 60,
      path: '/',
    })
    return res
  } catch (e) {
    console.error('[resend-otp] unexpected error:', e)
    return NextResponse.json({ error: 'Error interno.' }, { status: 500 })
  }
}
