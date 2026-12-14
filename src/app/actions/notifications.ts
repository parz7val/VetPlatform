'use server'

/**
 * Notifications — Thin Controller (Server Actions)
 *
 * Patrón Controller-Service:
 *  - Valida el contexto del servidor y delega la ejecución al servicio de dominio.
 *  - Erradica la confianza en parámetros del cliente (la sesión del servidor determina el profile_id).
 *  - Toda la lógica de negocio y seguridad Anti-BOLA reside en src/services/notifications.service.ts.
 */

import { revalidatePath } from 'next/cache'
import {
  getUnreadNotifications as svcGetUnreadNotifications,
  markNotificationAsRead as svcMarkNotificationAsRead,
  markAllNotificationsAsRead as svcMarkAllNotificationsAsRead,
  type NotificationRecord,
  type ServiceResult,
} from '@/services/notifications.service'

export async function getUnreadNotificationsAction(
  limit?: number
): Promise<ServiceResult<NotificationRecord[]>> {
  return svcGetUnreadNotifications(limit)
}

export async function markNotificationAsReadAction(
  notificationId: string
): Promise<ServiceResult<boolean>> {
  const result = await svcMarkNotificationAsRead(notificationId)
  if (result.success) {
    revalidatePath('/owner/notifications')
  }
  return result
}

export async function markAllNotificationsAsReadAction(): Promise<ServiceResult<boolean>> {
  const result = await svcMarkAllNotificationsAsRead()
  if (result.success) {
    revalidatePath('/owner/notifications')
  }
  return result
}
