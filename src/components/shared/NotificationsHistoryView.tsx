'use client'

import React, { useState } from 'react'
import { Bell, CheckSquare, Trash2, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import type { Notification } from '@/hooks/useNotifications'
import { useNotificationsHistory } from '@/hooks/useNotificationsHistory'
import { getNotificationMeta } from '@/lib/notifications/presentation'
import { formatDateTime } from '@/lib/utils/date'
import { isSafeInternalPath } from '@/lib/security/url-safety'
import { EmptyState } from '@/components/ui/empty-state'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useToast } from '@/components/ui/toast'

export interface NotificationsHistoryViewProps {
  profileId: string
  subtitle?: string
}

export default function NotificationsHistoryView({
  profileId,
  subtitle = 'Aquí puedes ver todas tus alertas e interacciones recientes.',
}: NotificationsHistoryViewProps) {
  const { allNotifications, setAllNotifications, loading } = useNotificationsHistory(profileId)
  const router = useRouter()
  const { toast } = useToast()

  const [actionError, setActionError] = useState<string | null>(null)
  const [confirmClearOpen, setConfirmClearOpen] = useState(false)
  const [clearing, setClearing] = useState(false)

  const handleMarkAsRead = async (id: string) => {
    setActionError(null)
    try {
      const res = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'No se pudo marcar la notificación como leída')
      }
      setAllNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)))
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Error al actualizar notificación'
      console.error('[NotificationsHistoryView]', message)
      setActionError(message)
      toast(message, 'error')
    }
  }

  const handleMarkAllAsRead = async () => {
    setActionError(null)
    try {
      const res = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAll: true }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'No se pudieron actualizar las notificaciones')
      }
      setAllNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
      toast('Todas las notificaciones marcadas como leídas', 'success')
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Error al actualizar notificaciones'
      console.error('[NotificationsHistoryView]', message)
      setActionError(message)
      toast(message, 'error')
    }
  }

  const handleDelete = async (id: string) => {
    setActionError(null)
    try {
      const res = await fetch(`/api/notifications?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'No se pudo eliminar la notificación')
      }
      setAllNotifications((prev) => prev.filter((n) => n.id !== id))
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Error al eliminar notificación'
      console.error('[NotificationsHistoryView]', message)
      setActionError(message)
      toast(message, 'error')
    }
  }

  const handleClearAllConfirm = async () => {
    setActionError(null)
    setClearing(true)
    try {
      const res = await fetch('/api/notifications?clearAll=true', {
        method: 'DELETE',
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'No se pudo vaciar el historial')
      }
      setAllNotifications([])
      setConfirmClearOpen(false)
      toast('Historial de notificaciones vaciado', 'success')
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Error al vaciar historial'
      console.error('[NotificationsHistoryView]', message)
      setActionError(message)
      toast(message, 'error')
    } finally {
      setClearing(false)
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
    <div className="mx-auto max-w-2xl px-4 py-6 pb-10">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            className="m-0 text-xl font-extrabold"
            style={{ color: 'var(--vp-ink)', fontFamily: 'var(--vp-font-display)' }}
          >
            Historial de Notificaciones
          </h1>
          <p className="mt-1 mb-0 text-xs" style={{ color: 'var(--vp-muted)' }}>
            {subtitle}
          </p>
        </div>

        {allNotifications.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleMarkAllAsRead}
              className="vp-btn vp-btn-secondary vp-btn-sm"
              title="Marcar todas como leídas"
            >
              <CheckSquare size={14} />
              <span>Leídas</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="vp-btn vp-btn-ghost vp-btn-sm"
              title="Vaciar todo"
            >
              <Trash2 size={14} />
              <span>Vaciar</span>
            </button>
          </div>
        )}
      </div>

      {actionError && (
        <div
          role="alert"
          className="mb-4 rounded-xl px-3.5 py-2.5 text-xs font-medium"
          style={{
            background: 'var(--vp-danger)',
            color: 'var(--vp-danger-fg)',
            border: '1px solid color-mix(in srgb, var(--vp-danger-fg) 28%, transparent)',
          }}
        >
          {actionError}
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-xs" style={{ color: 'var(--vp-muted)' }}>
          Cargando historial…
        </div>
      ) : allNotifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No tienes notificaciones"
          description="Las alertas que recibas aparecerán en esta lista."
          variant="card"
        />
      ) : (
        <div className="flex flex-col gap-2.5">
          {allNotifications.map((notif) => {
            const { Icon, bg, color } = getNotificationMeta(notif.type)
            const dateStr = formatDateTime(notif.created_at)

            return (
              <div
                key={notif.id}
                className="relative flex items-start gap-3 rounded-2xl p-3.5 transition-opacity"
                style={{
                  background: 'var(--vp-white)',
                  border: '1.5px solid var(--vp-border)',
                  boxShadow: 'var(--vp-shadow-sm)',
                  opacity: notif.is_read ? 0.75 : 1,
                }}
              >
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                  style={{ background: bg, color }}
                >
                  <Icon size={16} aria-hidden="true" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="m-0 text-xs font-bold" style={{ color: 'var(--vp-ink)' }}>
                      {notif.title}
                    </h2>
                    <span className="shrink-0 text-[10px]" style={{ color: 'var(--vp-muted)' }}>
                      {dateStr}
                    </span>
                  </div>
                  <p className="mt-0.5 mb-0 text-xs leading-relaxed" style={{ color: 'var(--vp-muted)' }}>
                    {notif.body}
                  </p>

                  {isSafeInternalPath(notif.action_url) && (
                    <button
                      type="button"
                      onClick={() => handleNotifClick(notif)}
                      className="mt-1.5 border-none bg-transparent p-0 text-[11.5px] font-bold underline cursor-pointer"
                      style={{ color: 'var(--vp-brand)' }}
                    >
                      Ver detalles
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleDelete(notif.id)}
                  aria-label="Eliminar notificación"
                  className="ml-1 shrink-0 rounded-md border-none bg-transparent p-1 transition-colors hover:bg-slate-100 cursor-pointer"
                  style={{ color: 'var(--vp-muted)' }}
                  title="Eliminar notificación"
                >
                  <X size={14} />
                </button>
              </div>
            )
          })}
        </div>
      )}

      <ConfirmDialog
        open={confirmClearOpen}
        title="Vaciar historial de notificaciones"
        description="Se eliminarán todas tus notificaciones guardadas. Esta acción no se puede deshacer."
        confirmLabel="Vaciar historial"
        variant="danger"
        loading={clearing}
        onConfirm={handleClearAllConfirm}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  )
}
