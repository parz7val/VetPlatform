import type React from 'react'
import {
  AlertTriangle,
  Bell,
  CalendarCheck,
  CalendarOff,
  CalendarX,
  CheckCircle2,
  FileText,
  MessageCircle,
  Pill,
  Sparkles,
  Syringe,
  Video,
} from 'lucide-react'
import { NOTIFICATION_TYPES } from './constants'

export const NEW_NOTIFICATION_EVENT = 'vp:new_notification'

export interface NotificationPresentation {
  Icon: React.ElementType
  bg: string
  color: string
  label: string
  isUrgent?: boolean
}

const URGENT_TYPES = new Set<string>([
  NOTIFICATION_TYPES.VIDEO_CALL_RINGING,
  NOTIFICATION_TYPES.VIDEO_CALL_WAITING,
  NOTIFICATION_TYPES.IMMEDIATE_ALERT,
])

const TYPE_META_MAP: Record<string, NotificationPresentation> = {
  [NOTIFICATION_TYPES.APPOINTMENT_CONFIRMED]: {
    Icon: CalendarCheck,
    bg: 'var(--vp-success)',
    color: 'var(--vp-success-fg)',
    label: 'Cita confirmada',
  },
  [NOTIFICATION_TYPES.APPOINTMENT_REJECTED]: {
    Icon: CalendarX,
    bg: 'var(--vp-danger)',
    color: 'var(--vp-danger-fg)',
    label: 'Cita rechazada',
  },
  [NOTIFICATION_TYPES.APPOINTMENT_CANCELLED]: {
    Icon: CalendarOff,
    bg: 'var(--vp-warning)',
    color: 'var(--vp-warning-fg)',
    label: 'Cita cancelada',
  },
  [NOTIFICATION_TYPES.APPOINTMENT_REQUEST]: {
    Icon: CalendarCheck,
    bg: 'var(--vp-brand-tint)',
    color: 'var(--vp-brand-dark)',
    label: 'Solicitud de cita',
  },
  [NOTIFICATION_TYPES.CONSULTATION_COMPLETED]: {
    Icon: CheckCircle2,
    bg: 'var(--vp-brand-tint)',
    color: 'var(--vp-brand)',
    label: 'Consulta completada',
  },
  [NOTIFICATION_TYPES.RECORD_PUBLISHED]: {
    Icon: FileText,
    bg: 'var(--vp-brand-soft)',
    color: 'var(--vp-brand-ink)',
    label: 'Informe disponible',
  },
  [NOTIFICATION_TYPES.PRESCRIPTION_READY]: {
    Icon: Pill,
    bg: 'var(--vp-info)',
    color: 'var(--vp-info-fg)',
    label: 'Receta lista',
  },
  [NOTIFICATION_TYPES.NEW_MESSAGE]: {
    Icon: MessageCircle,
    bg: 'var(--vp-brand-tint)',
    color: 'var(--vp-brand)',
    label: 'Nuevo mensaje',
  },
  [NOTIFICATION_TYPES.NEW_FILE]: {
    Icon: FileText,
    bg: 'var(--vp-brand-tint)',
    color: 'var(--vp-brand-dark)',
    label: 'Nuevo documento',
  },
  [NOTIFICATION_TYPES.VIDEO_CALL_RINGING]: {
    Icon: Video,
    bg: 'var(--vp-danger)',
    color: 'var(--vp-danger-fg)',
    label: 'Llamada entrante',
    isUrgent: true,
  },
  [NOTIFICATION_TYPES.VIDEO_CALL_WAITING]: {
    Icon: Video,
    bg: 'var(--vp-danger)',
    color: 'var(--vp-danger-fg)',
    label: 'Sala en espera',
    isUrgent: true,
  },
  [NOTIFICATION_TYPES.VIDEO_CALL_ACCEPTED]: {
    Icon: Video,
    bg: 'var(--vp-success)',
    color: 'var(--vp-success-fg)',
    label: 'Llamada aceptada',
  },
  [NOTIFICATION_TYPES.VIDEO_CALL_REJECTED]: {
    Icon: Video,
    bg: 'var(--vp-surface)',
    color: 'var(--vp-muted)',
    label: 'Llamada rechazada',
  },
  [NOTIFICATION_TYPES.VIDEO_CALL_ENDED]: {
    Icon: Video,
    bg: 'var(--vp-surface)',
    color: 'var(--vp-muted)',
    label: 'Llamada finalizada',
  },
  [NOTIFICATION_TYPES.VACCINE_RECORDED]: {
    Icon: Syringe,
    bg: 'var(--vp-success)',
    color: 'var(--vp-success-fg)',
    label: 'Vacuna registrada',
  },
  [NOTIFICATION_TYPES.VACCINE_REMINDER]: {
    Icon: Syringe,
    bg: 'var(--vp-warning)',
    color: 'var(--vp-warning-fg)',
    label: 'Recordatorio vacuna',
  },
  [NOTIFICATION_TYPES.IMMEDIATE_ALERT]: {
    Icon: AlertTriangle,
    bg: 'var(--vp-danger)',
    color: 'var(--vp-danger-fg)',
    label: 'Alerta urgente',
    isUrgent: true,
  },
  [NOTIFICATION_TYPES.IMMEDIATE_ACCEPTED]: {
    Icon: AlertTriangle,
    bg: 'var(--vp-success)',
    color: 'var(--vp-success-fg)',
    label: 'Urgencia aceptada',
  },
  [NOTIFICATION_TYPES.AI_TIPS_GENERATED]: {
    Icon: Sparkles,
    bg: 'var(--vp-info)',
    color: 'var(--vp-info-fg)',
    label: 'Consejo IA',
  },
  [NOTIFICATION_TYPES.AI_RECIPES_GENERATED]: {
    Icon: Sparkles,
    bg: 'var(--vp-info)',
    color: 'var(--vp-info-fg)',
    label: 'Plan IA',
  },
}

const DEFAULT_META: NotificationPresentation = {
  Icon: Bell,
  bg: 'var(--vp-brand-tint)',
  color: 'var(--vp-brand)',
  label: 'Notificación',
}

export function getNotificationMeta(type: string): NotificationPresentation {
  return TYPE_META_MAP[type] ?? DEFAULT_META
}

export function isUrgentNotificationType(type: string): boolean {
  return URGENT_TYPES.has(type)
}
