import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendInvitationEmail } from '@/lib/email'
import { decideInvitePet, type DecideInvitePetCode } from '@/lib/informes/invite-authorization'
import { randomInt } from 'crypto'

const INVITE_PET_DENY_MESSAGES: Record<DecideInvitePetCode, string> = {
  'not-found':        'Mascota no encontrada',
  'not-assigned-vet': 'No puedes invitar para una mascota que no es tu paciente',
  'takeover':         'No puedes transferir una mascota a otro tutor mediante una invitación',
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()
    const { data: profile } = await admin
      .from('profiles').select('id, role, full_name').eq('user_id', user.id).single()
      
    if (!profile) {
      return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })
    }

    const { email, role, pet_id, send_email = true } = await req.json().catch(() => ({}))
    if (!email || !role) return NextResponse.json({ error: 'Email y rol son requeridos' }, { status: 400 })

    // Validar quién puede invitar a quién
    const allowedRoles: Record<string, string[]> = {
      superadmin:   ['pet_owner', 'veterinarian', 'admin', 'superadmin'],
      admin:        ['pet_owner', 'veterinarian'],
      veterinarian: ['pet_owner', 'veterinarian'],
      pet_owner:    ['pet_owner'],
    }
    
    const userRole = profile.role ?? 'user'
    
    if (!allowedRoles[userRole]?.includes(role)) {
      return NextResponse.json({ error: `Tu rol (${userRole}) no puede invitar a un usuario con rol '${role}'` }, { status: 403 })
    }

    // Si la invitación lleva pet_id, validar que el invitador puede vincular
    // esta mascota concretamente (evita el secuestro de propiedad de mascotas
    // ajenas vía invitación — ver decideInvitePet). Aplica sin importar el rol.
    if (pet_id) {
      const { data: pet, error: petError } = await admin
        .from('pets')
        .select('id, owner_id, assigned_vet_id')
        .eq('id', pet_id)
        .maybeSingle()

      if (petError) {
        return NextResponse.json({ error: 'Error al verificar permisos' }, { status: 500 })
      }

      let currentOwnerEmail: string | null = null
      if (pet?.owner_id) {
        const { data: ownerProfile, error: ownerError } = await admin
          .from('profiles')
          .select('email')
          .eq('id', pet.owner_id)
          .maybeSingle()

        if (ownerError) {
          return NextResponse.json({ error: 'Error al verificar permisos' }, { status: 500 })
        }
        currentOwnerEmail = ownerProfile?.email ?? null
      }

      const decision = decideInvitePet({
        isSuperadmin:      userRole === 'superadmin',
        petExists:         !!pet,
        petOwnerId:        pet?.owner_id ?? null,
        petAssignedVetId:  pet?.assigned_vet_id ?? null,
        inviterProfileId:  profile.id,
        inviterIsVet:      userRole === 'veterinarian',
        invitedEmail:      email,
        currentOwnerEmail,
      })

      if ('deny' in decision) {
        return NextResponse.json({ error: INVITE_PET_DENY_MESSAGES[decision.code] }, { status: decision.status })
      }
    }

    // Generar PIN de 6 dígitos criptográficamente seguro
    const pinCode = String(randomInt(100000, 1000000))

    // Insertar en la tabla invitations
    const { data: inv, error } = await admin.from('invitations').insert({
      email,
      role,
      vet_id:     userRole === 'veterinarian' ? profile.id : null, // vet_id legacy behavior
      created_by: profile.id,
      pet_id:     pet_id || null,
      pin_code:   pinCode,
    }).select('*, pets(name)').single()

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://example.com'
    const inviteLink = `${appUrl}/auth/invite?token=${inv.token}`

    if (send_email) {
      await sendInvitationEmail({
        to:         email,
        clinicName: profile.full_name ?? 'VetPlatform',
        petName:    (inv as { pets?: { name: string } | null })?.pets?.name,
        role,
        inviteLink,
        expiresAt:  inv.expires_at,
        pinCode,
      })
    }

    // Devolvemos pin además del link para que la UI pueda mostrarlo al invitador
    return NextResponse.json({ success: true, invitation_id: inv.id, url: inviteLink, pin: pinCode })
  } catch (err) {
    console.error('Invitation error:', err)
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Error interno' }, { status: 500 })
  }
}
