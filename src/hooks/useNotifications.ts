import { useState, useEffect, useCallback } from 'react'
import { createClient, getCleanChannel } from '@/lib/supabase/client'
import { NEW_NOTIFICATION_EVENT } from '@/lib/notifications/presentation'
import {
  getUnreadNotificationsAction,
  markNotificationAsReadAction,
  markAllNotificationsAsReadAction,
} from '@/app/actions/notifications'

export interface Notification {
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

const MAX_UNREAD = 50

export function useNotifications(profileId: string | null) {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(false)

  // ─── Carga inicial de notificaciones no leídas ────────────────────────────
  const fetchUnread = useCallback(async () => {
    if (!profileId) return
    setLoading(true)
    try {
      const res = await getUnreadNotificationsAction(MAX_UNREAD)
      if (res.success) {
        setNotifications(res.data as Notification[])
      } else {
        console.error('[useNotifications] Error al obtener notificaciones:', res.error)
      }
    } catch (err: unknown) {
      console.error('Error fetching unread notifications:', err instanceof Error ? err.message : err)
    } finally {
      setLoading(false)
    }
  }, [profileId])

  // ─── Marcar una notificación como leída ──────────────────────────────────
  const markAsRead = useCallback(async (notificationId: string) => {
    if (!profileId || !notificationId) return
    try {
      setNotifications(prev => prev.filter(n => n.id !== notificationId))
      const res = await markNotificationAsReadAction(notificationId)
      if (!res.success) {
        console.error('[useNotifications] Error al marcar como leída:', res.error)
        fetchUnread()
      }
    } catch (err) {
      console.error('Error marking notification as read:', err)
      fetchUnread()
    }
  }, [profileId, fetchUnread])

  // ─── Marcar todas como leídas ─────────────────────────────────────────────
  const markAllAsRead = useCallback(async () => {
    if (!profileId) return
    try {
      setNotifications([])
      const res = await markAllNotificationsAsReadAction()
      if (!res.success) {
        console.error('[useNotifications] Error al marcar todas como leídas:', res.error)
        fetchUnread()
      }
    } catch (err) {
      console.error('Error marking all notifications as read:', err)
      fetchUnread()
    }
  }, [profileId, fetchUnread])

  // ─── Suscripción Realtime ─────────────────────────────────────────────────
  useEffect(() => {
    if (!profileId) return

    fetchUnread()

    const supabase = createClient()
    // Generar un sufijo único por instancia para evitar que getCleanChannel des-suscriba
    // a otros componentes que también observan notificaciones en la misma pantalla
    const instanceId = Math.random().toString(36).substring(2, 8)
    const channelName = `realtime_notifications_tutor:${profileId}:${instanceId}`

    const channel = getCleanChannel(supabase, channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${profileId}`,
        },
        async (payload: Record<string, unknown>) => {
          try {
            const eventType = payload.eventType as string

            if (eventType === 'INSERT') {
              const newNotif = payload.new as Notification

              // Auto-marcar como leído si el chat de esa conversación está abierto y visible
              const conversationId = (newNotif.metadata as Record<string, unknown> | null)?.conversation_id
              const isChatOpen = conversationId && typeof window !== 'undefined' && window.location.pathname.endsWith(
                `/messages/${conversationId}`
              )
              const isWindowVisible = typeof document !== 'undefined' && document.visibilityState === 'visible'

              if (newNotif.type === 'new_message' && isChatOpen && isWindowVisible) {
                markNotificationAsReadAction(newNotif.id).catch(err => {
                  console.error('[useNotifications] Error auto-marcando notificación de chat:', err)
                })
                return
              }

              // Actualización INMEDIATA de estado local (0 ms latencia)
              if (!newNotif.is_read) {
                setNotifications(prev => {
                  if (prev.some(n => n.id === newNotif.id)) return prev
                  return [newNotif, ...prev].slice(0, MAX_UNREAD)
                })

                // Disparar evento global en window para efectos de sonido/animación
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new CustomEvent(NEW_NOTIFICATION_EVENT, { detail: newNotif }))
                }
              }
            } else if (eventType === 'UPDATE') {
              const updated = payload.new as Notification
              if (updated.is_read) {
                setNotifications(prev => prev.filter(n => n.id !== updated.id))
              } else {
                setNotifications(prev => prev.map(n => n.id === updated.id ? updated : n))
              }
            } else if (eventType === 'DELETE') {
              const oldNotif = payload.old as { id: string }
              if (oldNotif?.id) {
                setNotifications(prev => prev.filter(n => n.id !== oldNotif.id))
              }
            }
          } catch (err) {
            console.error('[realtime-notifications] Error en callback:', err)
            fetchUnread()
          }
        }
      )
      .subscribe((status, err) => {
        if (status === 'CHANNEL_ERROR') {
          const errMsg = err instanceof Error
            ? err.message
            : (err && typeof err === 'object' ? JSON.stringify(err) : String(err || 'socket closed'))
          console.warn(`[realtime-notifications] CHANNEL_ERROR en ${channelName}. Detalles: ${errMsg}`)
        }
      })

    return () => {
      supabase.removeChannel(channel)
    }
  }, [profileId, fetchUnread])

  return {
    notifications,
    unreadCount: notifications.length,
    loading,
    refresh: fetchUnread,
    markAsRead,
    markAllAsRead,
  }
}

