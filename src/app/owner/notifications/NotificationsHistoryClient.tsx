'use client'

import React, { useState } from 'react'
import { Notification } from '@/hooks/useNotifications'
import { useNotificationsHistory } from '@/hooks/useNotificationsHistory'
import { 
  Bell, CheckCircle2, CalendarCheck, CalendarX,
  CalendarOff, MessageCircle, FileText, Video, Sparkles,
  AlertTriangle, Pill, Syringe, Trash2, CheckSquare, X
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { NOTIFICATION_TYPES } from '@/lib/notifications/constants'
import { formatDateTime } from '@/lib/utils/date'
import { isSafeInternalPath } from '@/lib/security/url-safety'

type Props = {
  profileId: string
}

function getNotifStyle(type: string) {
  switch (type) {
    case NOTIFICATION_TYPES.APPOINTMENT_CONFIRMED:
      return { Icon: CalendarCheck, bg: '#f0fdf4', color: '#16a34a', label: 'Cita confirmada' }
    case NOTIFICATION_TYPES.APPOINTMENT_REJECTED:
      return { Icon: CalendarX, bg: '#fef2f2', color: '#dc2626', label: 'Cita rechazada' }
    case NOTIFICATION_TYPES.APPOINTMENT_CANCELLED:
      return { Icon: CalendarOff, bg: '#fff7ed', color: '#ea580c', label: 'Cita cancelada' }
    case NOTIFICATION_TYPES.CONSULTATION_COMPLETED:
      return { Icon: CheckCircle2, bg: '#f0fdfa', color: '#0d9488', label: 'Consulta completada' }
    case NOTIFICATION_TYPES.RECORD_PUBLISHED:
      return { Icon: FileText, bg: '#e0e7ff', color: '#4f46e5', label: 'Informe disponible' }
    case NOTIFICATION_TYPES.PRESCRIPTION_READY:
      return { Icon: Pill, bg: '#f5f3ff', color: '#7c3aed', label: 'Receta lista' }
    case NOTIFICATION_TYPES.NEW_MESSAGE:
      return { Icon: MessageCircle, bg: '#eff6ff', color: '#2563eb', label: 'Nuevo mensaje' }
    case NOTIFICATION_TYPES.NEW_FILE:
      return { Icon: FileText, bg: '#f0f9ff', color: '#0284c7', label: 'Nuevo documento' }
    case NOTIFICATION_TYPES.VIDEO_CALL_RINGING:
    case NOTIFICATION_TYPES.VIDEO_CALL_WAITING:
      return { Icon: Video, bg: '#fff1f2', color: '#e11d48', label: 'Llamada entrante' }
    case NOTIFICATION_TYPES.VIDEO_CALL_ACCEPTED:
      return { Icon: Video, bg: '#f0fdf4', color: '#16a34a', label: 'Llamada aceptada' }
    case NOTIFICATION_TYPES.VIDEO_CALL_REJECTED:
    case NOTIFICATION_TYPES.VIDEO_CALL_ENDED:
      return { Icon: Video, bg: '#f3f4f6', color: '#4b5563', label: 'Llamada finalizada' }
    case NOTIFICATION_TYPES.VACCINE_RECORDED:
      return { Icon: Syringe, bg: '#f0fdfa', color: '#0d9488', label: 'Vacuna registrada' }
    case NOTIFICATION_TYPES.VACCINE_REMINDER:
      return { Icon: Syringe, bg: '#fffbeb', color: '#d97706', label: 'Recordatorio vacuna' }
    case NOTIFICATION_TYPES.IMMEDIATE_ALERT:
    case NOTIFICATION_TYPES.IMMEDIATE_ACCEPTED:
      return { Icon: AlertTriangle, bg: '#fef2f2', color: '#dc2626', label: 'Alerta urgente' }
    case NOTIFICATION_TYPES.AI_TIPS_GENERATED:
    case NOTIFICATION_TYPES.AI_RECIPES_GENERATED:
      return { Icon: Sparkles, bg: '#fffbeb', color: '#d97706', label: 'Consejo IA' }
    case NOTIFICATION_TYPES.APPOINTMENT_REQUEST:
      return { Icon: CalendarCheck, bg: '#eff6ff', color: '#2563eb', label: 'Solicitud de cita' }
    default:
      return { Icon: Bell, bg: '#eff6ff', color: '#2563eb', label: 'Notificación' }
  }
}

export default function NotificationsHistoryClient({ profileId }: Props) {
  const { allNotifications, setAllNotifications, loading } = useNotificationsHistory(profileId)
  const router = useRouter()


  const [actionError, setActionError] = useState<string | null>(null)

  const handleMarkAsRead = async (id: string) => {
    setActionError(null)
    try {
      const res = await fetch('/api/owner/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'No se pudo marcar la notificación como leída')
      }
      setAllNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n))
    } catch (e: any) {
      console.error(e)
      setActionError(e.message ?? 'Error al actualizar notificación')
    }
  }

  const handleMarkAllAsRead = async () => {
    setActionError(null)
    try {
      const res = await fetch('/api/owner/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAll: true }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'No se pudieron actualizar las notificaciones')
      }
      setAllNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
    } catch (e: any) {
      console.error(e)
      setActionError(e.message ?? 'Error al actualizar notificaciones')
    }
  }

  const handleDelete = async (id: string) => {
    setActionError(null)
    try {
      const res = await fetch(`/api/owner/notifications?id=${id}`, {
        method: 'DELETE',
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'No se pudo eliminar la notificación')
      }
      setAllNotifications(prev => prev.filter(n => n.id !== id))
    } catch (e: any) {
      console.error(e)
      setActionError(e.message ?? 'Error al eliminar notificación')
    }
  }

  const handleClearAll = async () => {
    if (!confirm('¿Estás seguro de que deseas vaciar tu historial de notificaciones?')) return
    setActionError(null)
    try {
      const res = await fetch('/api/owner/notifications?clearAll=true', {
        method: 'DELETE',
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'No se pudo vaciar el historial')
      }
      setAllNotifications([])
    } catch (e: any) {
      console.error(e)
      setActionError(e.message ?? 'Error al vaciar historial')
    }
  }

  const handleNotifClick = async (notif: Notification) => {
    if (!notif.is_read) {
      await handleMarkAsRead(notif.id)
    }
    if (isSafeInternalPath(notif.action_url)) {
      router.push(notif.action_url)
    }
  }

  return (
    <div style={{ padding: '24px 16px 40px', maxWidth: 640, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: 'var(--vp-ink)', fontFamily: 'var(--vp-font-display)' }}>
            Historial de Notificaciones
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--vp-muted)' }}>
            Aquí puedes ver todas tus alertas e interacciones recientes.
          </p>
        </div>

        {allNotifications.length > 0 && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={handleMarkAllAsRead}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '6px 12px', border: '1px solid var(--vp-border)',
                borderRadius: 10, background: '#fff', fontSize: 11.5,
                fontWeight: 600, color: 'var(--vp-ink)', cursor: 'pointer'
              }}
              title="Marcar todas como leídas"
            >
              <CheckSquare size={14} /> Leídas
            </button>
            <button
              onClick={handleClearAll}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '6px 12px', border: '1px solid var(--vp-border)',
                borderRadius: 10, background: '#fff', fontSize: 11.5,
                fontWeight: 600, color: 'var(--vp-coral)', cursor: 'pointer'
              }}
              title="Vaciar todo"
            >
              <Trash2 size={14} /> Vaciar
            </button>
          </div>
        )}
      </div>

      {actionError && (
        <div style={{ padding: '10px 14px', marginBottom: 16, borderRadius: 10, background: '#fee2e2', border: '1px solid #fca5a5', color: '#dc2626', fontSize: 12.5, fontWeight: 500 }}>
          {actionError}
        </div>
      )}

      {loading ? (
        <div style={{ padding: '40px 0', textAlign: 'center', color: 'var(--vp-muted)', fontSize: 13 }}>
          Cargando historial...
        </div>
      ) : allNotifications.length === 0 ? (
        <div style={{
          padding: '48px 24px', textAlign: 'center', background: '#fff',
          borderRadius: 16, border: '1px solid var(--vp-border)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10
        }}>
          <Bell size={32} style={{ color: 'var(--vp-muted)', opacity: 0.6 }} />
          <p style={{ margin: 0, fontSize: 13.5, fontWeight: 700, color: 'var(--vp-ink)' }}>No tienes notificaciones</p>
          <p style={{ margin: 0, fontSize: 12, color: 'var(--vp-muted)' }}>Las alertas que recibas aparecerán en esta lista.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {allNotifications.map(notif => {
            const { Icon, bg, color } = getNotifStyle(notif.type)
            const dateStr = formatDateTime(notif.created_at)

            return (
              <div
                key={notif.id}
                style={{
                  background: '#fff',
                  borderRadius: 14,
                  border: '1.5px solid var(--vp-border)',
                  padding: 14,
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 12,
                  boxShadow: '0 2px 8px rgba(0,0,0,0.02)',
                  opacity: notif.is_read ? 0.75 : 1,
                  position: 'relative'
                }}
              >
                <div style={{
                  width: 34, height: 34, borderRadius: '50%',
                  background: bg, color: color,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <Icon size={16} />
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                    <h4 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: 'var(--vp-ink)' }}>
                      {notif.title}
                    </h4>
                    <span style={{ fontSize: 10, color: 'var(--vp-muted)', flexShrink: 0 }}>
                      {dateStr}
                    </span>
                  </div>
                  <p style={{ margin: '3px 0 0', fontSize: 12, color: 'var(--vp-muted)', lineHeight: 1.45 }}>
                    {notif.body}
                  </p>
                  
                  {notif.action_url && (
                    <button
                      onClick={() => handleNotifClick(notif)}
                      style={{
                        margin: '6px 0 0', padding: 0, border: 'none', background: 'transparent',
                        color: 'var(--vp-coral)', fontSize: 11.5, fontWeight: 700,
                        cursor: 'pointer', textDecoration: 'underline'
                      }}
                    >
                      Ver detalles
                    </button>
                  )}
                </div>

                <button
                  onClick={() => handleDelete(notif.id)}
                  style={{
                    border: 'none', background: 'transparent', color: 'var(--vp-muted)',
                    cursor: 'pointer', padding: 2, flexShrink: 0, marginLeft: 6
                  }}
                  title="Eliminar notificación"
                >
                  <X size={14} />
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
