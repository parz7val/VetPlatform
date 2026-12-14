import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const admin = createAdminClient()

    const { data: profile } = await admin
      .from('profiles')
      .select('id, role')
      .eq('user_id', user.id)
      .single()

    if (!profile) {
      return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })
    }

    // Verify conversation membership
    const { data: conversation } = await admin
      .from('conversations')
      .select('id, owner_id, vet_id')
      .eq('id', id)
      .single()

    if (!conversation) {
      return NextResponse.json({ error: 'Conversación no encontrada' }, { status: 404 })
    }

    const isOwner = conversation.owner_id === profile.id
    const isVet = conversation.vet_id === profile.id

    if (!isOwner && !isVet) {
      return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
    }

    // Mark all unread messages sent by the OTHER party as read using admin client (bypasses RLS)
    const { error: updateErr } = await admin
      .from('conversation_messages')
      .update({ read_by_recipient: true })
      .eq('conversation_id', id)
      .neq('sender_profile_id', profile.id)
      .eq('read_by_recipient', false)

    if (updateErr) {
      console.error('[markAsRead API] Error updating messages:', updateErr)
      return NextResponse.json({ error: 'Error al actualizar estado de lectura' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error('[markAsRead API] Exception:', err)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}
