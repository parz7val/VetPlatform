import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendInvitationEmail } from '@/lib/email'
import { randomInt } from 'crypto'

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()
    const { data: profile } = await admin
      .from('profiles').select('id, role, full_name').eq('user_id', user.id).single()
    if (!profile || !['veterinarian'].includes(profile.role ?? '')) {
      return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
    }

    const { invitation_id } = await req.json().catch(() => ({}))
    const newExpiry = new Date()
    newExpiry.setDate(newExpiry.getDate() + 7)

    const { data: inv, error } = await admin.from('invitations')
      .update({ expires_at: newExpiry.toISOString() })
      .or(`created_by.eq.${profile.id},vet_id.eq.${profile.id}`)
      .eq('id', invitation_id)
      .is('used_at', null)
      .select('*, pets(name)')
      .single()

    if (error || !inv) return NextResponse.json({ error: 'Invitación no encontrada' }, { status: 404 })

    // Generar un PIN nuevo en cada reenvío (el anterior queda invalidado)
    const newPin = String(randomInt(100000, 1000000))
    const { error: pinErr } = await admin.from('invitations').update({ pin_code: newPin }).eq('id', invitation_id)
    if (pinErr) {
      console.error('[resend-invitation] Error al actualizar PIN en BD:', pinErr.message)
      return NextResponse.json({ error: 'No se pudo generar un nuevo código de verificación. Intenta de nuevo.' }, { status: 500 })
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://example.com'
    const inviteLink = `${appUrl}/auth/invite?token=${inv.token}`

    await sendInvitationEmail({
      to:         inv.email,
      clinicName: profile.full_name ?? 'VetPlatform',
      petName:    (inv as any).pets?.name,
      role:       inv.role,
      inviteLink,
      expiresAt:  inv.expires_at,
      pinCode:    newPin,
    })

    return NextResponse.json({ success: true })

  } catch (err) {
    console.error('Resend error:', err)
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Error interno' }, { status: 500 })
  }
}
