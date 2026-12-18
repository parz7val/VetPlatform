'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Bell, CheckCircle2, ShieldAlert, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useNotifications, type Notification } from '@/hooks/useNotifications'
import { useAccessRequests, type AccessRequest } from '@/hooks/useAccessRequests'
import { getCurrentProfileIdAction } from '@/app/actions/auth'
import ConsentModal from '@/components/owner/ConsentModal'
import {
  getNotificationMeta,
  isUrgentNotificationType,
  NEW_NOTIFICATION_EVENT,
} from '@/lib/notifications/presentation'
import { isSafeInternalPath } from '@/lib/security/url-safety'

export interface NotificationsBellProps {
  profileId?: string | null
  historyHref?: string
  showAccessRequests?: boolean
  align?: 'left' | 'right'
  buttonClassName?: string
}

function playNotificationChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(587.33, now)
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.1)
    gain.gain.setValueAtTime(0.12, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.3)
  } catch {
    // Ignore browser autoplay restrictions when audio context is blocked.
  }
}

export default function NotificationsBell({
  profileId: initialProfileId,
  historyHref = '/owner/notifications',
  showAccessRequests = false,
  align = 'right',
  buttonClassName = '',
}: NotificationsBellProps) {
  const [profileId, setProfileId] = useState<string | null>(initialProfileId ?? null)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [selectedRequest, setSelectedRequest] = useState<AccessRequest | null>(null)
  const [isRinging, setIsRinging] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const router = useRouter()

  const { notifications, unreadCount: notificationsUnread, markAsRead, markAllAsRead } =
    useNotifications(profileId)
  const { requests, fetchRequests } = useAccessRequests(showAccessRequests ? profileId : null)

  useEffect(() => {
    if (initialProfileId) {
      setProfileId(initialProfileId)
      return
    }
    let active = true
    getCurrentProfileIdAction().then((id) => {
      if (active && id) setProfileId(id)
    })
    return () => {
      active = false
    }
  }, [initialProfileId])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const handleNewNotif = () => {
      setIsRinging(true)
      playNotificationChime()
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => setIsRinging(false), 1200)
    }

    window.addEventListener(NEW_NOTIFICATION_EVENT, handleNewNotif)
    window.addEventListener('pf:new_notification', handleNewNotif)
    return () => {
      if (timer) clearTimeout(timer)
      window.removeEventListener(NEW_NOTIFICATION_EVENT, handleNewNotif)
      window.removeEventListener('pf:new_notification', handleNewNotif)
    }
  }, [])

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setDropdownOpen(false)
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  const totalUnread = (showAccessRequests ? requests.length : 0) + notificationsUnread

  const handleNotificationClick = async (notif: Notification) => {
    await markAsRead(notif.id)
    setDropdownOpen(false)
    if (isSafeInternalPath(notif.action_url)) {
      router.push(notif.action_url)
    }
  }

  const handleClearAll = async () => {
    await markAllAsRead()
    setDropdownOpen(false)
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setDropdownOpen((open) => !open)}
        aria-label={totalUnread > 0 ? `Notificaciones (${totalUnread} sin leer)` : 'Notificaciones'}
        aria-expanded={dropdownOpen}
        aria-haspopup="menu"
        className={`relative flex h-10 w-10 items-center justify-center rounded-full border-none bg-transparent transition-all duration-300 hover:bg-slate-100 cursor-pointer ${
          isRinging ? 'animate-bounce ring-2' : ''
        } ${buttonClassName}`}
        style={{
          color: isRinging ? 'var(--vp-danger-fg)' : 'var(--vp-ink)',
          ['--tw-ring-color' as string]: 'var(--vp-danger)',
        }}
      >
        <Bell size={19} className={isRinging ? 'rotate-12 transition-transform' : ''} />
        {totalUnread > 0 && (
          <span
            className={`absolute top-0.5 right-0.5 flex h-[15px] min-w-[15px] items-center justify-center rounded-full border-2 border-white px-1 text-[9px] font-extrabold text-white ${
              isRinging ? 'animate-bounce' : ''
            }`}
            style={{ backgroundColor: 'var(--vp-brand)' }}
          >
            {totalUnread > 99 ? '99+' : totalUnread}
          </span>
        )}
      </button>

      {dropdownOpen && (
        <div
          role="menu"
          className={`absolute ${align === 'left' ? 'left-0' : 'right-0'} z-50 mt-2 w-80 overflow-hidden rounded-2xl border shadow-xl animate-in fade-in slide-in-from-top-3 duration-200`}
          style={{ background: 'var(--vp-white)', borderColor: 'var(--vp-border)' }}
        >
          <div
            className="flex items-center justify-between border-b px-4 py-3"
            style={{ borderColor: 'var(--vp-border)' }}
          >
            <span
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--vp-ink)' }}
            >
              Notificaciones
            </span>
            <div className="flex items-center gap-2">
              {totalUnread > 0 && (
                <>
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                    style={{ background: 'var(--vp-brand-soft)', color: 'var(--vp-brand-dark)' }}
                  >
                    {totalUnread} pendientes
                  </span>
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="flex items-center gap-0.5 border-none bg-transparent text-[10px] transition-colors hover:opacity-80 cursor-pointer"
                    style={{ color: 'var(--vp-muted)' }}
                    title="Marcar todas como leídas"
                  >
                    <X size={11} />
                    Limpiar
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="max-h-64 divide-y overflow-y-auto" style={{ borderColor: 'var(--vp-border)' }}>
            {(!showAccessRequests || requests.length === 0) && notifications.length === 0 ? (
              <div className="space-y-1 p-6 text-center" style={{ color: 'var(--vp-muted)' }}>
                <CheckCircle2 className="mx-auto h-6 w-6 opacity-40" />
                <p className="text-xs font-medium" style={{ color: 'var(--vp-ink)' }}>
                  ¡Todo al día!
                </p>
                <p className="text-[10px]">No tienes notificaciones pendientes.</p>
              </div>
            ) : (
              <>
                {showAccessRequests &&
                  requests.map((req) => {
                    const clinicName = req.profiles?.full_name
                      ? `Dr/a. ${req.profiles.full_name}`
                      : 'Veterinario'
                    return (
                      <button
                        key={req.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setSelectedRequest(req)
                          setDropdownOpen(false)
                        }}
                        className="flex w-full items-start gap-3 border-none bg-transparent p-3.5 text-left transition hover:bg-slate-50 cursor-pointer"
                      >
                        <div
                          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                          style={{ background: 'var(--vp-warning)', color: 'var(--vp-warning-fg)' }}
                        >
                          <ShieldAlert className="h-4 w-4" />
                        </div>
                        <div className="space-y-0.5">
                          <p className="text-xs font-semibold leading-snug" style={{ color: 'var(--vp-ink)' }}>
                            Solicitud de Vinculación
                          </p>
                          <p className="text-[11px] leading-normal" style={{ color: 'var(--vp-muted)' }}>
                            <strong>{clinicName}</strong> quiere vincularse para atender a tus mascotas.
                          </p>
                          <p className="pt-1 text-[10px] font-bold" style={{ color: 'var(--vp-brand)' }}>
                            Toca para responder
                          </p>
                        </div>
                      </button>
                    )
                  })}

                {notifications.map((notif) => {
                  const { Icon, bg, color } = getNotificationMeta(notif.type)
                  const isUrgent = isUrgentNotificationType(notif.type)

                  return (
                    <button
                      key={notif.id}
                      type="button"
                      role="menuitem"
                      onClick={() => handleNotificationClick(notif)}
                      className="flex w-full items-start gap-3 border-none p-3.5 text-left transition hover:bg-slate-50 cursor-pointer"
                      style={{
                        background: isUrgent ? 'var(--vp-danger)' : 'transparent',
                      }}
                    >
                      <div
                        className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                        style={{ background: bg, color }}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="truncate text-xs font-semibold leading-snug" style={{ color: 'var(--vp-ink)' }}>
                          {notif.title}
                        </p>
                        <p className="line-clamp-2 text-[11px] leading-normal" style={{ color: 'var(--vp-muted)' }}>
                          {notif.body}
                        </p>
                        <p
                          className="pt-1 text-[10px] font-bold"
                          style={{ color: isUrgent ? 'var(--vp-danger-fg)' : 'var(--vp-brand)' }}
                        >
                          {isSafeInternalPath(notif.action_url) ? 'Toca para ver' : 'Marcar como leída'}
                        </p>
                      </div>
                    </button>
                  )
                })}
              </>
            )}
          </div>

          <div
            className="border-t p-2.5 text-center transition-colors hover:bg-slate-100"
            style={{ background: 'var(--vp-surface)', borderColor: 'var(--vp-border)' }}
          >
            <button
              type="button"
              onClick={() => {
                setDropdownOpen(false)
                router.push(historyHref)
              }}
              className="block w-full border-none bg-transparent text-xs font-bold hover:underline cursor-pointer"
              style={{ color: 'var(--vp-brand)' }}
            >
              Ver historial de notificaciones
            </button>
          </div>
        </div>
      )}

      {showAccessRequests && (
        <ConsentModal
          isOpen={!!selectedRequest}
          onClose={() => setSelectedRequest(null)}
          request={selectedRequest}
          onSuccess={fetchRequests}
        />
      )}
    </div>
  )
}
