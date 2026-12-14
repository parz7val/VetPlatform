import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendNewMessageToOwnerEmail } from '@/lib/email'
import { getLocalDateString, getLocalTimeString } from '@/lib/utils/time'

export const dynamic = 'force-dynamic'

const OwnerCreateSchema = z.object({
  vet_id:  z.string().uuid(),
  pet_id:  z.string().uuid().optional(),
  subject: z.string().min(1).max(200).trim(),
  body:    z.string().min(1).max(5000).trim(),
  metadata: z.record(z.string(), z.unknown()).optional(),
})

const VetCreateSchema = z.object({
  vet_id:           z.string().uuid().optional(),
  owner_profile_id: z.string().uuid(),
  pet_id:           z.string().uuid().optional(),
  subject:          z.string().min(1).max(200).trim(),
  body:             z.string().min(1).max(5000).trim(),
})

// POST /api/conversations — create a new thread + first message
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const admin = createAdminClient()

  const { data: profile } = await admin.from('profiles')
    .select('id, full_name, role').eq('user_id', user.id).maybeSingle()
  if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

  const rawBody = await req.json().catch(() => null)

  // ── Vet-initiated conversation ──
  if (profile.role === 'veterinarian') {
    const parsed = VetCreateSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Datos inválidos', details: parsed.error.flatten() }, { status: 400 })
    }
    const { owner_profile_id, pet_id, subject, body: messageBody } = parsed.data
    const chosenVetId = profile.id

    const { data: ownerProfile } = await admin.from('profiles')
      .select('id, full_name, email, user_id').eq('id', owner_profile_id).maybeSingle()
    if (!ownerProfile) return NextResponse.json({ error: 'Tutor no encontrado' }, { status: 404 })

    // Buscar conversación existente solo por pareja (owner, vet)
    const { data: existingConvs } = await admin.from('conversations')
      .select('id')
      .eq('owner_id', owner_profile_id)
      .eq('vet_id', chosenVetId)
      .order('last_message_at', { ascending: false })
      .limit(1)
    const existingConv = existingConvs?.[0] ?? null

    let conversation
    let isNew = false

    if (existingConv) {
      conversation = existingConv
      await admin.from('conversations').update({ status: 'open' }).eq('id', conversation.id)
    } else {
      const { data: newConv, error: convErr } = await admin.from('conversations').insert({
        owner_id:  owner_profile_id,
        vet_id:    chosenVetId,
        pet_id:    pet_id ?? null,
        subject,
        metadata:  {},
      }).select().single()
      if (convErr) return NextResponse.json({ error: 'Error al crear la conversación' }, { status: 500 })
      conversation = newConv
      isNew = true
    }

    const { data: message, error: msgErr } = await admin.from('conversation_messages').insert({
      conversation_id:   conversation.id,
      sender_profile_id: profile.id,
      sender_role:       profile.role,
      body:              messageBody,
    }).select().single()
    if (msgErr) {
      if (isNew) await admin.from('conversations').delete().eq('id', conversation.id)
      return NextResponse.json({ error: 'Error al enviar el mensaje' }, { status: 500 })
    }

    try {
      if (ownerProfile.email) {
        await sendNewMessageToOwnerEmail({
          to:         ownerProfile.email,
          ownerName:  ownerProfile.full_name ?? 'Hola',
          clinicName: profile.full_name ?? 'Veterinario',
          subject,
          preview:    messageBody.slice(0, 200),
          threadUrl:  `${process.env.NEXT_PUBLIC_APP_URL ?? 'https://example.com'}/owner/messages/${conversation.id}`,
        })
      }
    } catch (err) {
      console.error('[conversations] vet-initiated email failed:', err)
    }

    return NextResponse.json({ conversation, message }, { status: 201 })
  }

  // ── Owner-initiated conversation ──
  if (profile.role !== 'pet_owner') {
    return NextResponse.json({ error: 'Rol no permitido' }, { status: 403 })
  }

  const parsed = OwnerCreateSchema.safeParse(rawBody)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos inválidos', details: parsed.error.flatten() }, { status: 400 })
  }
  const { vet_id, pet_id, subject, body: messageBody, metadata } = parsed.data

  // Anti-BOLA: Verificar que la mascota pertenece al tutor solicitante
  if (pet_id) {
    const { data: pet } = await admin
      .from('pets')
      .select('id')
      .eq('id', pet_id)
      .eq('owner_id', profile.id)
      .maybeSingle()
    if (!pet) {
      return NextResponse.json({ error: 'Mascota no encontrada o sin acceso' }, { status: 403 })
    }
  }

  // Buscar conversación existente solo por pareja (owner, vet) — modelo 1 conversación por persona
  const { data: existingConvs } = await admin.from('conversations')
    .select('id, metadata')
    .eq('owner_id', profile.id)
    .eq('vet_id', vet_id)
    .order('last_message_at', { ascending: false })
    .limit(1)

  const existingConv = existingConvs?.[0] ?? null

  let conversation
  let isNew = false

  if (existingConv) {
    conversation = existingConv
    const newMetadata = metadata ? { ...(existingConv.metadata as any), ...metadata } : existingConv.metadata
    await admin.from('conversations').update({
      status: 'open',
      metadata: newMetadata,
    }).eq('id', conversation.id)
  } else {
    const { data: newConv, error: convErr } = await admin.from('conversations').insert({
        owner_id:  profile.id,
        vet_id,
        pet_id:    pet_id ?? null,
        subject,
        metadata:  metadata ?? {},
      }).select().single()

    if (convErr) {
      return NextResponse.json({ error: 'Error al crear la conversación' }, { status: 500 })
    }
    conversation = newConv
    isNew = true
  }

  const { data: message, error: msgErr } = await admin.from('conversation_messages').insert({
    conversation_id:   conversation.id,
    sender_profile_id: profile.id,
    sender_role:       'pet_owner',
    body:              messageBody,
  }).select().single()

  if (msgErr) {
    if (isNew) await admin.from('conversations').delete().eq('id', conversation.id)
    return NextResponse.json({ error: 'Error al enviar el mensaje' }, { status: 500 })
  }

  let appointment = null
  if (metadata?.appointment_type) {
    const now = new Date()
    const isInmediata = metadata.appointment_type === 'inmediata' || metadata.appointment_type === 'immediate'
    const todayStr = getLocalDateString(now, 'Europe/Madrid')
    const localTimeStr = `${getLocalTimeString(now, 'Europe/Madrid')}:00`
    const { data: appt } = await admin.from('appointments').insert({
      vet_id,
      pet_id:           pet_id ?? null,
      owner_id:         profile.id,
      appointment_date: isInmediata
        ? todayStr
        : ((metadata.preferred_date as string | undefined) ?? todayStr),
      appointment_time: isInmediata
        ? localTimeStr
        : '09:00:00',
      reason:           messageBody,
      status:           'pending',
      appointment_type: metadata.appointment_type as string,
      modality:         (metadata.modality as string | undefined) ?? 'presencial',
      is_virtual:       metadata.modality === 'videollamada',
    }).select().single()
    appointment = appt
  }

  return NextResponse.json({ conversation, message, appointment }, { status: 201 })
}

// GET /api/conversations — list conversations for the authenticated user
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const page   = Math.max(0, parseInt(searchParams.get('page') ?? '0'))
  const status = searchParams.get('status') ?? 'open'
  const from   = page * 20
  const to     = from + 19

  const admin = createAdminClient()

  const { data: profile } = await admin.from('profiles')
    .select('id, role').eq('user_id', user.id).single()
  if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

  let query = admin.from('conversations')
    .select(`
      id, subject, status, last_message_at, created_at,
      pet_id, vet_id,
      pets(name, species),
      profiles!conversations_owner_id_fkey(id, full_name),
      unread_count:conversation_messages(count)
    `)
    .eq('status', status)
    .order('last_message_at', { ascending: false })
    .range(from, to)

  if (profile.role === 'pet_owner') {
    query = query.eq('owner_id', profile.id)
  } else if (['veterinarian'].includes(profile.role)) {
    query = query.eq('vet_id', profile.id)
  } else {
    return NextResponse.json({ error: 'Rol no permitido' }, { status: 403 })
  }

  const { data: conversations, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ conversations: conversations ?? [] })
}
