import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendNewMessageToOwnerEmail, sendNewMessageToClinicEmail } from '@/lib/email'
import { isSystemMessage } from '@/lib/conversations/system-messages'
import { checkRateLimit } from '@/lib/redis'
import { getClientIp } from '@/lib/ip'

export const dynamic = 'force-dynamic'

const Schema = z.object({
  body:            z.string().min(1).max(5000).trim(),
  attachment_path: z.string().optional(),
})

// POST /api/conversations/[id]/messages — send a message to a thread
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const admin = createAdminClient()

  const { data: profile } = await admin.from('profiles')
    .select('id, full_name, role').eq('user_id', user.id).single()
  if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

  const ip = getClientIp(req)
  const rateCheck = await checkRateLimit({
    ip,
    email: `chat_msg:${profile.id}`,
    maxRequests: 30,
    windowSeconds: 60,
  })

  if (rateCheck.blocked) {
    return NextResponse.json(
      { error: 'Límite de mensajes por minuto excedido. Por favor espera un momento.' },
      { status: 429 }
    )
  }

  const body = await req.json().catch(() => null)
  const parsed = Schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos inválidos' }, { status: 400 })
  }

  // Prevent users from forging platform system messages
  if (isSystemMessage(parsed.data.body)) {
    return NextResponse.json({ error: 'Formato de mensaje no permitido' }, { status: 400 })
  }

  // Fetch and verify conversation access
  const { data: conversation } = await admin.from('conversations')
    .select('id, status, owner_id, vet_id, subject, pets(name)')
    .eq('id', id)
    .single()

  if (!conversation) return NextResponse.json({ error: 'Conversación no encontrada' }, { status: 404 })
  if (conversation.status !== 'open') {
    return NextResponse.json({ error: 'Esta conversación está cerrada' }, { status: 409 })
  }

  const isOwner = conversation.owner_id === profile.id
  const isVetStaff = ['veterinarian'].includes(profile.role) && conversation.vet_id === profile.id

  if (!isOwner && !isVetStaff) {
    return NextResponse.json({ error: 'Sin acceso a esta conversación' }, { status: 403 })
  }

  const senderRole = profile.role as 'pet_owner' | 'veterinarian'

  const { data: message, error: msgErr } = await admin.from('conversation_messages').insert({
    conversation_id:   id,
    sender_profile_id: profile.id,
    sender_role:       senderRole,
    body:              parsed.data.body,
    attachment_path:   parsed.data.attachment_path ?? null,
  }).select().single()

  if (msgErr) {
    return NextResponse.json({ error: 'Error al enviar el mensaje' }, { status: 500 })
  }

  // Dynamic recipient resolution: sender is either owner_id or vet_id
  const recipientId = profile.id === conversation.owner_id ? conversation.vet_id : conversation.owner_id

  const { data: recipientProfile } = await admin.from('profiles')
    .select('id, email, full_name, role')
    .eq('id', recipientId)
    .maybeSingle()

  const isRecipientVet = recipientProfile?.role === 'veterinarian'

  // ── In-App Notification ──
  try {
    const previewText = parsed.data.body.slice(0, 80) + (parsed.data.body.length > 80 ? '...' : '')
    const notifTitle = `Mensaje de ${profile.full_name ?? 'Contacto'}`

    await admin.from('notifications').insert({
      recipient_id: recipientId,
      sender_id: profile.id,
      type: 'new_message',
      title: notifTitle,
      body: previewText,
      action_url: isRecipientVet ? `/vet/messages/${id}` : `/owner/messages/${id}`,
      metadata: { conversation_id: id, message_id: message.id }
    })
  } catch (err) {
    console.error('Error inserting message notification:', err)
  }

  // Email notification
  try {
    const petName = (conversation.pets as { name?: string } | null)?.name

    if (recipientProfile?.email) {
      if (isRecipientVet) {
        await sendNewMessageToClinicEmail({
          to:         recipientProfile.email,
          ownerName:  profile.full_name ?? 'Un usuario',
          clinicName: recipientProfile.full_name ?? 'Veterinario',
          petName,
          subject:    conversation.subject,
          preview:    parsed.data.body.slice(0, 200),
          threadUrl:  `${process.env.NEXT_PUBLIC_APP_URL ?? 'https://example.com'}/vet/messages/${id}`,
        }).catch(e => console.error('[email/clinic] failed:', e))
      } else {
        await sendNewMessageToOwnerEmail({
          to:         recipientProfile.email,
          ownerName:  recipientProfile.full_name ?? 'Hola',
          clinicName: profile.full_name ?? 'Veterinario',
          petName,
          subject:    conversation.subject,
          preview:    parsed.data.body.slice(0, 200),
          threadUrl:  `${process.env.NEXT_PUBLIC_APP_URL ?? 'https://example.com'}/owner/messages/${id}`,
        }).catch(e => console.error('[email/owner] failed:', e))
      }
    }
  } catch (err) {
    console.error('[conversations/messages] email notification failed:', err)
  }

  return NextResponse.json({ message }, { status: 201 })
}
