import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyOtpToken } from '@/lib/otp'
import { checkRateLimit } from '@/lib/redis'
import { getClientIp } from '@/lib/ip'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const { code, attempt_id, token: bodyToken } = body
    const token = req.cookies.get('pf_otp')?.value || bodyToken

    if (!token) {
      return NextResponse.json(
        { error: 'Sesión expirada o token inexistente. Regístrate de nuevo o presiona Reenviar.' },
        { status: 400 }
      )
    }
    if (!attempt_id) {
      return NextResponse.json({ error: 'Falta identificador de intento (attempt_id).' }, { status: 400 })
    }

    const ip = getClientIp(req)
    const rateCheck = await checkRateLimit({
      ip,
      email: attempt_id,
      maxAttempts: 5,
      windowSeconds: 900,
    })

    if (rateCheck.blocked) {
      return NextResponse.json(
        { error: 'Demasiados intentos fallidos. Por favor solicita un nuevo código.' },
        { status: 429 }
      )
    }

    const result = verifyOtpToken(token, String(code).trim(), attempt_id)
    if (!result) {
      return NextResponse.json({ error: 'Código incorrecto o expirado.' }, { status: 400 })
    }

    const admin = createAdminClient()

    const { error: insertError } = await admin.from('auth_attempts').insert({
      attempt_id,
      email: result.email,
      status: 'pending'
    })

    if (insertError) {
      if (insertError.code === '23505') {
        const { data: attempt } = await admin.from('auth_attempts').select('status').eq('attempt_id', attempt_id).maybeSingle()
        if (attempt?.status === 'success') {
          return NextResponse.json({ error: 'Este intento ya fue procesado.', already_verified: true }, { status: 400 })
        }
        if (attempt?.status === 'failed') {
          return NextResponse.json({ error: 'El intento falló anteriormente. Solicita un nuevo código.' }, { status: 400 })
        }
        return NextResponse.json({ error: 'Se está procesando tu solicitud, por favor espera.' }, { status: 429 })
      }
      console.error('[verify-otp] auth_attempts insert error:', insertError)
      return NextResponse.json({ error: 'Error interno.' }, { status: 500 })
    }

    const { error: updateError } = await admin.auth.admin.updateUserById(result.userId, {
      email_confirm: true,
    })

    if (updateError) {
      console.error('[verify-otp] updateUserById error:', updateError.message)
      await admin.from('auth_attempts').update({ status: 'failed' }).eq('attempt_id', attempt_id)
      return NextResponse.json({ error: 'Error al activar la cuenta.' }, { status: 500 })
    }

    await admin.from('auth_attempts').update({ status: 'success' }).eq('attempt_id', attempt_id)

    const res = NextResponse.json({ success: true, email: result.email })
    res.cookies.delete('pf_otp')
    return res
  } catch (e) {
    console.error('[verify-otp] unexpected error:', e)
    return NextResponse.json({ error: 'Error interno.' }, { status: 500 })
  }
}
