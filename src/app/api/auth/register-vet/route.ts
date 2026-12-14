import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendOtpEmail } from '@/lib/email'
import { generateCode, createOtpToken } from '@/lib/otp'
import { checkRateLimit } from '@/lib/redis'
import crypto from 'crypto'
import { getClientIp } from '@/lib/ip'

export async function POST(req: NextRequest) {
  try {
    const { email, password, full_name, phone } = await req.json().catch(() => ({}))

    if (!email?.trim() || !password || !full_name?.trim() || !phone?.trim()) {
      return NextResponse.json({ error: 'Campos requeridos' }, { status: 400 })
    }
    if (password.length < 8) {
      return NextResponse.json({ error: 'La contraseña debe tener mínimo 8 caracteres' }, { status: 400 })
    }

    // ── Rate Limiting (Fail-Open) ───────────────────────────────────────────
    const ip = getClientIp(req)
      ?? req.headers.get('x-real-ip')
      ?? '127.0.0.1'
    const rl = await checkRateLimit({ ip, email: email.trim().toLowerCase() })
    if (rl.blocked) {
      return NextResponse.json(
        { error: 'Demasiados intentos. Por favor espera unos minutos e intenta de nuevo.' },
        { status: 429 }
      )
    }
    // ────────────────────────────────────────────────────────────────────────

    const admin = createAdminClient()
    const normalizedEmail = email.trim().toLowerCase()
    const normalizedName = full_name.trim()

    // Bloquear si ya existe una invitación activa para este email
    const { data: activeInvite } = await admin.from('invitations')
      .select('id')
      .eq('email', normalizedEmail)
      .is('used_at', null)
      .maybeSingle()

    if (activeInvite) {
      return NextResponse.json(
        { error: 'Tienes una invitación pendiente. Usa el link que recibiste para registrarte.' },
        { status: 400 }
      )
    }

    // Crear cuenta en Supabase Auth con rol 'veterinarian' en app_metadata.
    // El trigger handle_new_user() creará la fila en public.profiles con rol 'veterinarian'.
    const { data: userData, error: createError } = await admin.auth.admin.createUser({
      email: normalizedEmail,
      password,
      user_metadata: { role: 'veterinarian', full_name: normalizedName, phone: phone.trim() },
      app_metadata:  { role: 'veterinarian' },
      email_confirm: false,
    })

    let userId: string | null = userData?.user?.id ?? null

    if (createError) {
      const msg = createError.message.toLowerCase()
      if (msg.includes('already') || msg.includes('registered') || msg.includes('unique')) {
        // Verificar si la cuenta existente ya completó la verificación de email
        const { data: isVerified } = await admin.rpc('check_user_email_verified', { p_email: normalizedEmail })
        if (isVerified) {
          return NextResponse.json({ error: 'already_registered' }, { status: 409 })
        }

        // Si la cuenta existe pero nunca fue verificada (limbo de registro), recuperamos el user_id
        const { data: existingProfile } = await admin
          .from('profiles')
          .select('user_id')
          .eq('email', normalizedEmail)
          .maybeSingle()

        const targetUserId = existingProfile?.user_id
        if (!targetUserId) {
          return NextResponse.json({ error: 'already_registered' }, { status: 409 })
        }

        userId = targetUserId

        // Actualizar credenciales y metadata
        const { error: updateErr } = await admin.auth.admin.updateUserById(targetUserId, {
          password,
          user_metadata: { role: 'veterinarian', full_name: normalizedName, phone: phone.trim() },
          app_metadata:  { role: 'veterinarian' },
        })

        if (updateErr) {
          console.error('[register-vet] updateUserById for unverified vet error:', updateErr.message)
          return NextResponse.json({ error: 'No se pudo crear la cuenta.' }, { status: 400 })
        }
      } else {
        console.error('[register-vet] createUser error:', createError.message)
        return NextResponse.json({ error: 'No se pudo crear la cuenta.' }, { status: 400 })
      }
    }

    if (!userId) {
      return NextResponse.json({ error: 'No se pudo crear la cuenta.' }, { status: 400 })
    }

    // Guardar teléfono y rol en profiles
    const { error: profileErr } = await admin.from('profiles').update({
      phone: phone.trim(),
      role: 'veterinarian',
      full_name: normalizedName,
    }).eq('user_id', userId)
    if (profileErr) {
      console.error(
        '[register-vet] ALERTA CRÍTICA: No se pudo actualizar el perfil del veterinario. ' +
        `user_id=${userId} error=${profileErr.message}`
      )
    }

    // Generar y enviar OTP
    const code = generateCode()
    const attempt_id = crypto.randomUUID()
    const token = createOtpToken(userId, normalizedEmail, normalizedName, code, attempt_id)

    let emailSent = true
    try {
      const { error: emailError } = await sendOtpEmail({ to: normalizedEmail, name: normalizedName, code })
      if (emailError) {
        console.error('[register-vet] sendOtpEmail non-fatal error:', emailError)
        emailSent = false
      }
    } catch (e) {
      console.error('[register-vet] sendOtpEmail exception handled:', e)
      emailSent = false
    }

    const res = NextResponse.json({ success: true, attempt_id, email_sent: emailSent })
    res.cookies.set('pf_otp', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 15 * 60,
      path: '/',
    })
    return res
  } catch (e) {
    console.error('[register-vet] unexpected error:', e)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}
