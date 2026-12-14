import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles').select('id').eq('user_id', user.id).single()
  if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

  const { data, error } = await admin
    .from('notifications')
    .select('*')
    .eq('recipient_id', profile.id)
    .order('created_at', { ascending: false })
    .limit(100)

  if (error) {
    console.error('[notifications GET] Failed to fetch notifications:', error.message)
    return NextResponse.json({ error: 'Error al obtener notificaciones' }, { status: 500 })
  }

  return NextResponse.json({ notifications: data || [] })
}

export async function PATCH(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles').select('id').eq('user_id', user.id).single()
  if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

  const body = await req.json().catch(() => ({})) as { id?: string; markAll?: boolean }

  if (body.markAll) {
    const { error } = await admin
      .from('notifications')
      .update({ is_read: true })
      .eq('recipient_id', profile.id)
      .eq('is_read', false)

    if (error) {
      console.error('[notifications PATCH] Failed to mark all as read:', error.message)
      return NextResponse.json({ error: 'No se pudieron actualizar las notificaciones' }, { status: 500 })
    }
    return NextResponse.json({ ok: true })
  }

  if (!body.id) {
    return NextResponse.json({ error: 'id o markAll es requerido' }, { status: 400 })
  }

  // Anti-BOLA: verify notification belongs to recipient profile.id
  const { error } = await admin
    .from('notifications')
    .update({ is_read: true })
    .eq('id', body.id)
    .eq('recipient_id', profile.id)

  if (error) {
    console.error('[notifications PATCH] Failed to mark as read:', error.message)
    return NextResponse.json({ error: 'No se pudo actualizar la notificación' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}

export async function DELETE(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles').select('id').eq('user_id', user.id).single()
  if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')
  const clearAll = searchParams.get('clearAll') === 'true'

  if (clearAll) {
    const { error } = await admin
      .from('notifications')
      .delete()
      .eq('recipient_id', profile.id)

    if (error) {
      console.error('[notifications DELETE] Failed to clear all:', error.message)
      return NextResponse.json({ error: 'No se pudo vaciar el historial' }, { status: 500 })
    }
    return NextResponse.json({ ok: true })
  }

  if (!id) {
    return NextResponse.json({ error: 'id o clearAll es requerido' }, { status: 400 })
  }

  // Anti-BOLA: verify notification belongs to recipient profile.id
  const { error } = await admin
    .from('notifications')
    .delete()
    .eq('id', id)
    .eq('recipient_id', profile.id)

  if (error) {
    console.error('[notifications DELETE] Failed to delete notification:', error.message)
    return NextResponse.json({ error: 'No se pudo eliminar la notificación' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
