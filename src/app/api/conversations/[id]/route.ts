import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

const PatchSchema = z.object({
  status: z.enum(['open', 'closed', 'archived']),
})

// GET /api/conversations/[id] — thread detail with messages
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const admin = createAdminClient()

  const { data: profile } = await admin.from('profiles')
    .select('id, role').eq('user_id', user.id).single()
  if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

  // Fetch conversation with access check
  const { data: conversation } = await admin.from('conversations')
    .select(`
      id, subject, status, last_message_at, created_at,
      owner_id, vet_id, pet_id,
      pets(id, name, species),
      profiles!conversations_owner_id_fkey(id, full_name)
    `)
    .eq('id', id)
    .single()

  if (!conversation) return NextResponse.json({ error: 'Conversación no encontrada' }, { status: 404 })

  // Access check
  const isOwner = conversation.owner_id === profile.id
  const isVetStaff = ['veterinarian'].includes(profile.role) && conversation.vet_id === profile.id

  if (!isOwner && !isVetStaff) {
    return NextResponse.json({ error: 'Sin acceso a esta conversación' }, { status: 403 })
  }

  // Fetch messages
  const { searchParams } = new URL(req.url)
  const before = searchParams.get('before') // ISO timestamp for cursor pagination
  let msgQuery = admin.from('conversation_messages')
    .select('id, sender_profile_id, sender_role, body, attachment_path, read_by_recipient, created_at, profiles(full_name)')
    .eq('conversation_id', id)
    .order('created_at', { ascending: true })
    .limit(50)

  if (before) {
    msgQuery = msgQuery.lt('created_at', before)
  }

  const { data: messages } = await msgQuery

  // Mark unread messages as read for this user
  const unreadIds = (messages ?? [])
    .filter(m => !m.read_by_recipient && m.sender_profile_id !== profile.id)
    .map(m => m.id)

  if (unreadIds.length > 0) {
    await admin.from('conversation_messages')
      .update({ read_by_recipient: true })
      .in('id', unreadIds)
  }

  return NextResponse.json({ conversation, messages: messages ?? [] })
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const admin = createAdminClient()

  const { data: profile } = await admin.from('profiles')
    .select('id, role').eq('user_id', user.id).single()
  if (!profile || !['veterinarian'].includes(profile.role)) {
    return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
  }

  const body = await req.json().catch(() => null)
  const parsed = PatchSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Estado inválido' })
  }

  const { data: updated, error } = await admin.from('conversations')
    .update({ status: parsed.data.status })
    .eq('id', id)
    .eq('vet_id', profile.id)
    .select()
    .single()

  if (error || !updated) {
    return NextResponse.json({ error: 'No se pudo actualizar la conversación' }, { status: 404 })
  }

  return NextResponse.json({ conversation: updated })
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const admin = createAdminClient()

  const { data: profile } = await admin.from('profiles')
    .select('id, role').eq('user_id', user.id).single()
  if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

  // Fetch conversation with access check
  const { data: conversation } = await admin.from('conversations')
    .select('id, owner_id, vet_id')
    .eq('id', id)
    .single()

  if (!conversation) return NextResponse.json({ error: 'Conversación no encontrada' }, { status: 404 })

  const isOwner = conversation.owner_id === profile.id
  const isVet = conversation.vet_id === profile.id

  if (!isOwner && !isVet) {
    return NextResponse.json({ error: 'Sin acceso a esta conversación' }, { status: 403 })
  }

  const { searchParams } = new URL(req.url)
  const clearOnly = searchParams.get('clear') === 'true'

  if (clearOnly) {
    const { error } = await admin.from('conversation_messages')
      .delete()
      .eq('conversation_id', id)

    if (error) {
      return NextResponse.json({ error: 'No se pudo vaciar la conversación' }, { status: 500 })
    }

    return NextResponse.json({ success: true, cleared: true })
  } else {
    const { error } = await admin.from('conversations')
      .delete()
      .eq('id', id)

    if (error) {
      return NextResponse.json({ error: 'No se pudo eliminar la conversación' }, { status: 500 })
    }

    return NextResponse.json({ success: true, deleted: true })
  }
}
