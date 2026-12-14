import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyOtpToken } from '@/lib/otp'
import { checkRateLimit, redis } from '@/lib/redis'
import { createHash } from 'crypto'
import { getClientIp } from '@/lib/ip'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const { token, code, newPassword } = body
    
    if (!token || !code || !newPassword) {
      return NextResponse.json({ error: 'Faltan campos requeridos' }, { status: 400 })
    }

    const ip = getClientIp(req)
    const rateCheck = await checkRateLimit({
      ip,
      email: `reset_pw:${ip}`,
      maxRequests: 5,
      windowSeconds: 900,
    })

    if (rateCheck.blocked) {
      return NextResponse.json(
        { error: 'Demasiados intentos fallidos. Intenta más tarde.' },
        { status: 429 }
      )
    }

    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return NextResponse.json({ error: 'La contraseña debe tener al menos 8 caracteres' }, { status: 400 })
    }

    // Verificar si el token ya fue consumido (Protección anti-replay)
    const tokenHash = createHash('sha256').update(String(token)).digest('hex')
    const alreadyConsumed = await redis.get(`otp_consumed:${tokenHash}`)
    if (alreadyConsumed) {
      return NextResponse.json({ error: 'Este código o token ya fue utilizado. Solicita uno nuevo.' }, { status: 400 })
    }

    // Verificar el token y el código
    const valid = verifyOtpToken(token, code)
    if (!valid) {
      return NextResponse.json({ error: 'El código es inválido o ha expirado' }, { status: 400 })
    }

    const { userId } = valid
    const admin = createAdminClient()

    // Actualizar la contraseña en Supabase Auth
    const { error: updateError } = await admin.auth.admin.updateUserById(userId, {
      password: newPassword,
    })

    if (updateError) {
      console.error('[reset-password] Error de Supabase:', updateError)
      return NextResponse.json({ error: 'No se pudo actualizar la contraseña' }, { status: 500 })
    }

    // Marcar token como consumido inmediatamente en Redis
    await redis.setex(`otp_consumed:${tokenHash}`, 900, '1')

    return NextResponse.json({ success: true })
  } catch (e) {
    console.error('[reset-password] Error inesperado:', e)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}
