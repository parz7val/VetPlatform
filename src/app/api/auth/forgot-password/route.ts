import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { generateCode, createOtpToken } from '@/lib/otp'
import { sendPasswordResetOtpEmail } from '@/lib/email'
import { checkRateLimit } from '@/lib/redis'
import { getClientIp } from '@/lib/ip'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const { email } = body
    if (!email) {
      return NextResponse.json({ error: 'Email requerido' }, { status: 400 })
    }

    const ip = getClientIp(req)
    const rateCheck = await checkRateLimit({
      ip,
      email: `forgot_pw:${email.trim().toLowerCase()}`,
      maxRequests: 3,
      windowSeconds: 900,
    })

    if (rateCheck.blocked) {
      return NextResponse.json(
        { error: 'Demasiadas solicitudes de recuperación. Intenta más tarde.' },
        { status: 429 }
      )
    }

    const admin = createAdminClient()
    
    // Buscar si el usuario existe en los perfiles
    const { data: profile, error } = await admin
      .from('profiles')
      .select('user_id, email, full_name')
      .eq('email', email.trim().toLowerCase())
      .single()

    // Para evitar enumeración de usuarios, siempre devolvemos un éxito aparente
    // incluso si el usuario no existe en la tabla pública.
    if (error || !profile || !profile.user_id) {
      return NextResponse.json({ success: true })
    }

    // Confirmar que el usuario existe genuinamente en el núcleo de Supabase Auth
    const { data: authUser, error: authError } = await admin.auth.admin.getUserById(profile.user_id)
    
    // Si el usuario es fantasma (está en profiles pero fue eliminado de auth.users)
    if (authError || !authUser || !authUser.user) {
      return NextResponse.json({ success: true })
    }

    const code = generateCode()
    // CRÍTICO: Empaquetar el ID real de auth.users, nunca el ID público del perfil
    const token = createOtpToken(authUser.user.id, authUser.user.email || profile.email, profile.full_name || '', code)
    
    // Obtener la URL base de la app para el enlace
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://example.com'
    const resetUrl = `${appUrl}/auth/reset-password?token=${token}`

    const { error: emailError } = await sendPasswordResetOtpEmail({
      to: profile.email,
      name: profile.full_name || '',
      code,
      resetUrl
    })

    if (emailError) {
      console.error('[forgot-password] Error enviando email:', emailError)
      return NextResponse.json({ error: 'Error enviando el correo de recuperación' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (e) {
    console.error('[forgot-password] Error inesperado:', e)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}
