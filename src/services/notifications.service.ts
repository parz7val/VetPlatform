import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export interface NotificationRecord {
  id: string
  recipient_id: string
  recipient_user_id: string | null
  sender_id: string | null
  type: string
  title: string
  body: string
  action_url: string | null
  is_read: boolean
  metadata: Record<string, unknown>
  created_at: string
  updated_at: string
}

export type ServiceResult<T> =
  | { success: true; data: T }
  | { success: false; error: string }

async function getAuthenticatedProfile() {
  const supabase = await createClient()
  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser()

  if (authErr || !user) {
    return { success: false as const, error: 'No autorizado' }
  }

  const admin = createAdminClient()
  const { data: profile, error: profErr } = await admin
    .from('profiles')
    .select('id')
    .eq('user_id', user.id)
    .single()

  if (profErr || !profile) {
    console.error('[NotificationsService] Perfil no encontrado para el usuario:', user.id, profErr?.message)
    return { success: false as const, error: 'Perfil no encontrado' }
  }

  return { success: true as const, profile, admin }
}

export async function getUnreadNotifications(
  limit: number = 50
): Promise<ServiceResult<NotificationRecord[]>> {
  const auth = await getAuthenticatedProfile()
  if (!auth.success) {
    return { success: false, error: auth.error }
  }

  const { profile, admin } = auth

  const { data, error } = await admin
    .from('notifications')
    .select('*')
    .eq('recipient_id', profile.id)
    .eq('is_read', false)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('[NotificationsService] Error al obtener notificaciones no leídas:', error.message)
    return { success: false, error: 'Error al consultar notificaciones' }
  }

  return { success: true, data: (data as NotificationRecord[]) || [] }
}

export async function markNotificationAsRead(
  notificationId: string
): Promise<ServiceResult<boolean>> {
  if (!notificationId) {
    return { success: false, error: 'ID de notificación inválido' }
  }

  const auth = await getAuthenticatedProfile()
  if (!auth.success) {
    return { success: false, error: auth.error }
  }

  const { profile, admin } = auth

  // Anti-BOLA: strictly verify notification belongs to recipient profile.id
  const { data, error } = await admin
    .from('notifications')
    .update({ is_read: true, updated_at: new Date().toISOString() })
    .eq('id', notificationId)
    .eq('recipient_id', profile.id)
    .select('id')
    .maybeSingle()

  if (error) {
    console.error('[NotificationsService] Error al marcar notificación como leída:', error.message)
    return { success: false, error: 'Error al actualizar notificación' }
  }

  if (!data) {
    return { success: false, error: 'Notificación no encontrada o no autorizada' }
  }

  return { success: true, data: true }
}

export async function markAllNotificationsAsRead(): Promise<ServiceResult<boolean>> {
  const auth = await getAuthenticatedProfile()
  if (!auth.success) {
    return { success: false, error: auth.error }
  }

  const { profile, admin } = auth

  const { error } = await admin
    .from('notifications')
    .update({ is_read: true, updated_at: new Date().toISOString() })
    .eq('recipient_id', profile.id)
    .eq('is_read', false)

  if (error) {
    console.error('[NotificationsService] Error al marcar todas las notificaciones como leídas:', error.message)
    return { success: false, error: 'Error al actualizar notificaciones' }
  }

  return { success: true, data: true }
}
