'use client'

import React, { useState, useEffect, useRef } from 'react'
import {
  Bell, ShieldAlert, CheckCircle2, CalendarCheck, CalendarX,
  CalendarOff, MessageCircle, FileText, Video, Sparkles,
  AlertTriangle, Pill, Syringe, X,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useNotifications, Notification } from '@/hooks/useNotifications'
import { useAccessRequests, AccessRequest } from '@/hooks/useAccessRequests'
import { getCurrentProfileIdAction } from '@/app/actions/auth'
import ConsentModal from './ConsentModal'
import { NOTIFICATION_TYPES } from '@/lib/notifications/constants'

// ─── Íconos y colores por tipo de notificación ────────────────────────────────

interface NotifStyle {
  Icon: React.ElementType
  bg: string
  color: string
  label: string
}

function getNotifStyle(type: string): NotifStyle {
  switch (type) {
    case NOTIFICATION_TYPES.APPOINTMENT_CONFIRMED:
      return { Icon: CalendarCheck, bg: 'bg-green-50',  color: 'text-green-600',  label: 'Cita confirmada' }
    case NOTIFICATION_TYPES.APPOINTMENT_REJECTED:
      return { Icon: CalendarX,    bg: 'bg-red-50',     color: 'text-red-500',    label: 'Cita rechazada' }
    case NOTIFICATION_TYPES.APPOINTMENT_CANCELLED:
      return { Icon: CalendarOff,  bg: 'bg-orange-50',  color: 'text-orange-500', label: 'Cita cancelada' }
    case NOTIFICATION_TYPES.CONSULTATION_COMPLETED:
      return { Icon: CheckCircle2, bg: 'bg-teal-50',    color: 'text-teal-600',   label: 'Consulta completada' }
    case NOTIFICATION_TYPES.RECORD_PUBLISHED:
      return { Icon: FileText,     bg: 'bg-indigo-50',  color: 'text-indigo-600', label: 'Informe disponible' }
    case NOTIFICATION_TYPES.PRESCRIPTION_READY:
      return { Icon: Pill,         bg: 'bg-violet-50',  color: 'text-violet-600', label: 'Receta lista' }
    case NOTIFICATION_TYPES.NEW_MESSAGE:
      return { Icon: MessageCircle, bg: 'bg-blue-50',   color: 'text-blue-600',   label: 'Nuevo mensaje' }
    case NOTIFICATION_TYPES.NEW_FILE:
      return { Icon: FileText,     bg: 'bg-sky-50',     color: 'text-sky-600',    label: 'Nuevo documento' }
    case NOTIFICATION_TYPES.VIDEO_CALL_RINGING:
    case NOTIFICATION_TYPES.VIDEO_CALL_WAITING:
      return { Icon: Video,        bg: 'bg-rose-50',    color: 'text-rose-500',   label: 'Llamada entrante' }
    case NOTIFICATION_TYPES.VIDEO_CALL_ACCEPTED:
      return { Icon: Video,        bg: 'bg-green-50',   color: 'text-green-600',  label: 'Llamada aceptada' }
    case NOTIFICATION_TYPES.VIDEO_CALL_REJECTED:
    case NOTIFICATION_TYPES.VIDEO_CALL_ENDED:
      return { Icon: Video,        bg: 'bg-gray-100',   color: 'text-gray-500',   label: 'Llamada finalizada' }
    case NOTIFICATION_TYPES.VACCINE_RECORDED:
      return { Icon: Syringe,      bg: 'bg-teal-50',    color: 'text-teal-600',   label: 'Vacuna registrada' }
    case NOTIFICATION_TYPES.VACCINE_REMINDER:
      return { Icon: Syringe,      bg: 'bg-amber-50',   color: 'text-amber-600',  label: 'Recordatorio vacuna' }
    case NOTIFICATION_TYPES.IMMEDIATE_ALERT:
    case NOTIFICATION_TYPES.IMMEDIATE_ACCEPTED:
      return { Icon: AlertTriangle, bg: 'bg-red-50',    color: 'text-red-600',    label: 'Alerta urgente' }
    case NOTIFICATION_TYPES.AI_TIPS_GENERATED:
    case NOTIFICATION_TYPES.AI_RECIPES_GENERATED:
      return { Icon: Sparkles,     bg: 'bg-amber-50',   color: 'text-amber-500',  label: 'Consejo IA' }
    case NOTIFICATION_TYPES.APPOINTMENT_REQUEST:
      return { Icon: CalendarCheck, bg: 'bg-blue-50',    color: 'text-blue-600',   label: 'Solicitud de cita' }
    default:
      return { Icon: Bell,         bg: 'bg-blue-50',    color: 'text-blue-600',   label: 'Notificación' }
  }
}

/** Valida que action_url sea una ruta relativa interna antes de navegar. */
function isSafeInternalUrl(url: string | null): url is string {
  if (!url) return false
  try {
    // Las URLs relativas comienzan con / pero no con // (que podría ser externa)
    return url.startsWith('/') && !url.startsWith('//')
  } catch {
    return false
  }
}

export default function DirectorioNotificationsBell({ profileId: initialProfileId }: { profileId?: string }) {
  const [profileId, setProfileId] = useState<string | null>(initialProfileId ?? null)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [selectedRequest, setSelectedRequest] = useState<AccessRequest | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const router = useRouter()
  const { notifications, unreadCount: notificationsUnread, markAsRead, markAllAsRead } = useNotifications(profileId)
  const { requests, fetchRequests } = useAccessRequests(profileId)

  const [isRinging, setIsRinging] = useState(false)

  // Sync profileId state if the initialProfileId prop changes/resolves
  useEffect(() => {
    if (initialProfileId) {
      setProfileId(initialProfileId)
    } else {
      getCurrentProfileIdAction().then(id => {
        if (id) setProfileId(id)
      })
    }
  }, [initialProfileId])

  // Escuchar notificaciones en tiempo real para disparar animación y sonido
  useEffect(() => {
    const handleNewNotif = () => {
      setIsRinging(true)
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        if (AudioCtx) {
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
        }
      } catch { /* Ignorar restricciones de autoplay */ }

      const timer = setTimeout(() => setIsRinging(false), 1200)
      return () => clearTimeout(timer)
    }

    window.addEventListener('pf:new_notification', handleNewNotif)
    return () => window.removeEventListener('pf:new_notification', handleNewNotif)
  }, [])

  // 3. Cerrar dropdown al hacer clic fuera del componente
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const totalUnread = requests.length + notificationsUnread

  const handleNotificationClick = async (notif: Notification) => {
    await markAsRead(notif.id)
    setDropdownOpen(false)
    if (isSafeInternalUrl(notif.action_url)) {
      router.push(notif.action_url)
    }
  }

  const handleClearAll = async () => {
    await markAllAsRead()
    setDropdownOpen(false)
  }

  return (
    <div className="relative" ref={containerRef}>
      {/* Bell Button */}
      <button
        type="button"
        onClick={() => setDropdownOpen(!dropdownOpen)}
        className={`relative flex items-center justify-center w-10 h-10 rounded-full transition-all duration-300 hover:bg-gray-100 ${
          isRinging ? 'animate-bounce text-red-500 ring-2 ring-red-300' : ''
        }`}
        style={{ color: 'var(--vp-ink)' }}
      >
        <Bell size={19} className={isRinging ? 'rotate-12 transition-transform' : ''} />
        {totalUnread > 0 && (
          <span
            className={`absolute top-0.5 right-0.5 text-white text-[9px] font-extrabold min-w-[15px] h-[15px] rounded-full flex items-center justify-center px-1 border-2 border-white ${
              isRinging ? 'animate-bounce' : ''
            }`}
            style={{ backgroundColor: 'var(--vp-coral)' }}
          >
            {totalUnread}
          </span>
        )}
      </button>

      {/* Notifications Dropdown Panel */}
      {dropdownOpen && (
        <div
          className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border z-50 overflow-hidden animate-in fade-in slide-in-from-top-3 duration-200"
          style={{ borderColor: 'var(--vp-border)' }}
        >
          {/* Header */}
          <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--vp-border)' }}>
            <span className="text-xs font-bold text-gray-900 uppercase tracking-wider">Notificaciones</span>
            <div className="flex items-center gap-2">
              {totalUnread > 0 && (
                <>
                  <span className="text-[10px] px-2 py-0.5 bg-vp-coral-soft text-vp-coral font-bold rounded-full">
                    {totalUnread} pendientes
                  </span>
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="text-[10px] text-gray-400 hover:text-gray-600 transition-colors flex items-center gap-0.5"
                    title="Marcar todas como leídas"
                  >
                    <X size={11} />
                    Limpiar
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto divide-y divide-gray-100">
            {requests.length === 0 && notifications.length === 0 ? (
              <div className="p-6 text-center text-gray-500 space-y-1">
                <CheckCircle2 className="w-6 h-6 text-gray-300 mx-auto" />
                <p className="text-xs font-medium text-gray-700">¡Todo al día!</p>
                <p className="text-[10px]">No tienes notificaciones pendientes.</p>
              </div>
            ) : (
              <>
                {/* Access requests */}
                {requests.map(req => {
                  const clinicName = req.profiles?.full_name ? `Dr/a. ${req.profiles.full_name}` : 'Veterinario'
                  return (
                    <button
                      key={req.id}
                      onClick={() => {
                        setSelectedRequest(req)
                        setDropdownOpen(false)
                      }}
                      className="w-full text-left p-3.5 hover:bg-gray-50 transition flex gap-3 items-start"
                    >
                      <div className="w-8 h-8 rounded-full flex items-center justify-center bg-amber-50 text-amber-600 flex-shrink-0 mt-0.5">
                        <ShieldAlert className="w-4 h-4" />
                      </div>
                      <div className="space-y-0.5">
                        <p className="text-xs font-semibold text-gray-900 leading-snug">
                          Solicitud de Vinculación
                        </p>
                        <p className="text-[11px] text-gray-600 leading-normal">
                          <strong>{clinicName}</strong> quiere vincularse para atender a tus mascotas.
                        </p>
                        <p className="text-[10px] text-vp-coral font-bold pt-1">
                          Toca para responder
                        </p>
                      </div>
                    </button>
                  )
                })}

                {/* General Notifications */}
                {notifications.map(notif => {
                  const { Icon, bg, color } = getNotifStyle(notif.type)
                  const isUrgent = [
                    NOTIFICATION_TYPES.VIDEO_CALL_RINGING,
                    NOTIFICATION_TYPES.VIDEO_CALL_WAITING,
                    NOTIFICATION_TYPES.IMMEDIATE_ALERT,
                  ].includes(notif.type as never)

                  return (
                    <button
                      key={notif.id}
                      onClick={() => handleNotificationClick(notif)}
                      className={`w-full text-left p-3.5 hover:bg-gray-50 transition flex gap-3 items-start${isUrgent ? ' bg-rose-50/40' : ''}`}
                    >
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${bg} ${color} flex-shrink-0 mt-0.5`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="space-y-0.5 flex-1 min-w-0">
                        <p className="text-xs font-semibold text-gray-900 leading-snug truncate">
                          {notif.title}
                        </p>
                        <p className="text-[11px] text-gray-600 leading-normal line-clamp-2">
                          {notif.body}
                        </p>
                        <p className={`text-[10px] font-bold pt-1 ${isUrgent ? 'text-rose-500' : 'text-vp-coral'}`}>
                          {isSafeInternalUrl(notif.action_url) ? 'Toca para ver' : 'Leída'}
                        </p>
                      </div>
                    </button>
                  )
                })}
              </>
            )}
          </div>

          <div className="p-2.5 border-t text-center bg-slate-50 hover:bg-slate-100 transition-colors" style={{ borderColor: 'var(--vp-border)' }}>
            <button
              type="button"
              onClick={() => {
                setDropdownOpen(false)
                router.push('/owner/notifications')
              }}
              className="text-xs font-bold text-vp-coral hover:underline w-full block"
            >
              Ver historial de notificaciones
            </button>
          </div>
        </div>
      )}

      {/* Consent Modal Trigger */}
      <ConsentModal
        isOpen={!!selectedRequest}
        onClose={() => setSelectedRequest(null)}
        request={selectedRequest}
        onSuccess={fetchRequests}
      />
    </div>
  )
}
