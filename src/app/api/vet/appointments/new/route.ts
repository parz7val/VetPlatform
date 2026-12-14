import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { formatDate } from '@/lib/utils/date'
import { isVetLinkedToOwner } from '@/lib/informes/vet-owner-link'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const body = await req.json().catch(() => ({}))
  const {
    pet_id, owner_id, appointment_date, appointment_time, reason, modality
  } = body

  if (!pet_id || !owner_id || !appointment_date || !appointment_time || !reason) {
    return NextResponse.json({ error: 'Faltan datos requeridos' }, { status: 400 })
  }

  const admin = createAdminClient()

  // Verify vet profile
  const { data: profile } = await admin.from('profiles').select('id, role').eq('user_id', user.id).maybeSingle()
  if (!profile || !['veterinarian', 'superadmin'].includes(profile.role)) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  }

  // ── Authorization: this vet may only book on behalf of owners it is
  // actually linked to (same owner-scoped rule as GET /api/vet/pets and
  // POST /api/vet/informes). Without this, any vet could mint a
  // status:'confirmed' appointment for an arbitrary pet/owner pair, which
  // downstream routes (e.g. POST /api/vet/informes) would then trust as
  // proof of a legitimate relationship. superadmin bypasses.
  const {
    data: pet,
    error: petLookupError,
  } = await admin.from('pets').select('id, name, owner_id, assigned_vet_id').eq('id', pet_id).maybeSingle()

  if (petLookupError) {
    return NextResponse.json({ error: 'Error al verificar permisos' }, { status: 500 })
  }
  if (!pet) {
    return NextResponse.json({ error: 'Mascota no encontrada' }, { status: 404 })
  }
  if (pet.owner_id !== owner_id) {
    return NextResponse.json(
      { error: 'Los datos de la mascota y el tutor no coinciden' },
      { status: 400 }
    )
  }

  const isSuperadmin = profile.role === 'superadmin'
  const isAssignedVet = pet.assigned_vet_id === profile.id

  if (!isSuperadmin && !isAssignedVet) {
    const linkResult = await isVetLinkedToOwner(admin, profile.id, owner_id)
    if (linkResult.error) {
      return NextResponse.json({ error: 'Error al verificar permisos' }, { status: 500 })
    }
    if (!linkResult.linked) {
      return NextResponse.json(
        { error: 'No puedes agendar citas para tutores que no son tuyos' },
        { status: 403 }
      )
    }
  }

  // Create appointment
  const { data: appt, error: apptErr } = await admin.from('appointments').insert({
    pet_id,
    owner_id,
    vet_id: profile.id, // Assigned to the vet who creates it
    appointment_date,
    appointment_time,
    reason,
    modality: modality ?? 'presencial',
    status: 'confirmed',
    is_virtual: modality === 'videollamada'
  }).select().single()

  if (apptErr || !appt) {
    return NextResponse.json({ error: 'Error al crear la cita' }, { status: 500 })
  }

  // Format date and time for message
  const dateFormatted = formatDate(appointment_date, 'full')
  const timeFormatted = appointment_time.slice(0, 5)

  const autoMessage = [
    `¡Hola! Hemos agendado una cita para ${pet?.name ?? 'tu mascota'}.`,
    `📅 Fecha: ${dateFormatted}`,
    `🕐 Hora: ${timeFormatted}`,
    `📍 Modalidad: ${modality === 'videollamada' ? 'Videollamada' : 'Presencial'}`,
    `📋 Motivo: ${reason}`,
    '',
    'Si tienes alguna duda o necesitas reprogramar, puedes escribirnos por este medio.',
    '— Sistema VetPlatform'
  ].join('\n')

  // Find or Create Conversation strictly by pair (owner_id, vet_id)
  const { data: existingConv } = await admin
    .from('conversations')
    .select('id')
    .eq('owner_id', owner_id)
    .eq('vet_id', profile.id)
    .order('last_message_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  let conversation
  let isNew = false

  if (existingConv) {
    conversation = existingConv
    await admin.from('conversations').update({
      status: 'open',
      metadata: { appointment_id: appt.id },
    }).eq('id', conversation.id)
  } else {
    const { data: newConv, error: convErr } = await admin.from('conversations').insert({
      owner_id,
      vet_id: profile.id,
      pet_id,
      subject: `Consulta sobre ${pet?.name ?? 'mascota'}`,
      metadata: { appointment_id: appt.id },
    }).select().single()

    if (convErr || !newConv) {
      // We don't rollback the appointment because it's already created, but we return an error for the chat part
      return NextResponse.json({ appointment: appt, error: 'Cita creada, pero hubo un error al iniciar el chat.' }, { status: 201 })
    }
    conversation = newConv
    isNew = true
  }

  // Insert message
  const { error: msgErr } = await admin.from('conversation_messages').insert({
    conversation_id: conversation.id,
    sender_profile_id: profile.id,
    sender_role: profile.role,
    body: autoMessage,
  })

  if (msgErr && isNew) {
    await admin.from('conversations').delete().eq('id', conversation.id)
  }

  return NextResponse.json({ appointment: appt, conversation })
}
