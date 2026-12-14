import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendWelcomeEmail } from '@/lib/email'
import { timingSafeEqual } from 'crypto'
import { checkRateLimit } from '@/lib/redis'
import { getClientIp } from '@/lib/ip'

function safeComparePin(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  return timingSafeEqual(bufA, bufB)
}

export async function POST(req: NextRequest) {
  try {
    const { token, full_name, password, gender, pin } = await req.json().catch(() => ({}))

    // ── Escudo Perimetral: Rate Limiting (Fail-Open) ──────────────────────
    const ip = getClientIp(req)
      ?? req.headers.get('x-real-ip')
      ?? '127.0.0.1'
    const rl = await checkRateLimit({
      ip,
      email: token ? `accept_invite:${token}` : `accept_invite:${ip}`,
      maxRequests: 5,
      windowSeconds: 900,
    })
    if (rl.blocked) {
      return NextResponse.json(
        { error: 'Demasiados intentos. Por favor espera unos minutos e intenta de nuevo.' },
        { status: 429 }
      )
    }
    // ─────────────────────────────────────────────────────────────────────

    if (!token || !password || !full_name || !gender) {
      return NextResponse.json({ error: 'Faltan campos requeridos' }, { status: 400 })
    }
    if (typeof password !== 'string' || password.length < 8) {
      return NextResponse.json({ error: 'La contraseña debe tener al menos 8 caracteres' }, { status: 400 })
    }
    if (!['male', 'female', 'other'].includes(gender)) {
      return NextResponse.json({ error: 'Sexo inválido' }, { status: 400 })
    }

    const admin = createAdminClient()

    // Validar invitación pre-creación
    const { data: inv } = await admin.from('invitations')
      .select('*')
      .eq('token', token)
      .single()

    if (!inv)                                  return NextResponse.json({ error: 'Token inválido' }, { status: 404 })
    if (inv.used_at)                           return NextResponse.json({ error: 'Invitación ya usada' }, { status: 409 })
    if (new Date(inv.expires_at) < new Date()) return NextResponse.json({ error: 'Invitación expirada' }, { status: 410 })

    // Validación obligatoria de PIN de seguridad si la invitación fue protegida con PIN
    if (inv.pin_code) {
      const pinStr = pin !== undefined && pin !== null ? String(pin).trim() : ''
      if (!pinStr || !safeComparePin(pinStr, String(inv.pin_code).trim())) {
        return NextResponse.json({ error: 'PIN de seguridad inválido o faltante' }, { status: 401 })
      }
    }

    // Crear usuario
    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email:         inv.email,
      password,
      email_confirm: true,
      user_metadata: { role: inv.role, full_name },
      app_metadata: { role: inv.role },
    })

    if (authError) {
      console.error('[accept-invite] auth error:', authError)
      return NextResponse.json({ error: 'USER_CREATION_FAILED' }, { status: 400 })
    }

    // SECURITY NOTE: accept_invite_tx vive en la base de datos (fuera de este
    // repo) y escribe pets.owner_id/assigned_vet_id directo desde la
    // invitación, igual que hacía el update sin condición que se corrigió en
    // src/app/api/auth/link-invite/route.ts (ver filterSafePetIdsForOwnershipSync).
    // Le falta el mismo guard "sin dueño O ya es dueño de este perfil" a nivel
    // de función SQL — hay que parchearlo en la migración/función fuente
    // (fuera de este repo, sin acceso DDL directo desde acá; ver
    // supabase/README.md, sección "Pendiente / seguridad").
    // Hoy la ruta de creación de invitaciones (POST /api/invitations/create,
    // ver decideInvitePet) ya bloquea que exista una invitación maliciosa
    // apuntando a la mascota de otro tutor, así que este flujo está protegido
    // en el origen — esto es defensa en profundidad, no el fix primario.
    const { error: rpcError } = await admin.rpc('accept_invite_tx', {
      p_user_id: authData.user.id,
      p_token: token,
      p_full_name: full_name,
      p_email: inv.email
    })

    if (rpcError) {
      console.error('[accept-invite] rpc error:', rpcError)
      // Rollback de la cuenta huérfana
      await admin.auth.admin.deleteUser(authData.user.id)
      return NextResponse.json({ error: 'SYSTEM_ERROR_RETRY' }, { status: 500 })
    }

    // Email de bienvenida
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://example.com'
    await sendWelcomeEmail({
      to:         inv.email,
      name:       full_name,
      clinicName: 'VetPlatform',
      loginUrl:   `${appUrl}/auth/login`,
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[accept-invite] catch error:', err)
    return NextResponse.json({ error: 'SYSTEM_ERROR' }, { status: 500 })
  }
}
