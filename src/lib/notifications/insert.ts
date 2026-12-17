/**
 * insertNotification — helper centralizado para insertar notificaciones.
 *
 * Responsabilidades:
 * 1. Verifica que el destinatario tenga notifications_enabled = true (si existe el campo).
 * 2. Inserta la notificación vía Admin Client (bypasa RLS — siempre usar admin aquí).
 * 3. Registra errores en consola sin lanzar excepción (non-blocking para las rutas API).
 *
 * Uso:
 *   const admin = createAdminClient()
 *   await insertNotification(admin, {
 *     recipient_id: owner.id,
 *     sender_id: vet.id,
 *     type: NOTIFICATION_TYPES.RECORD_PUBLISHED,
 *     title: 'Informe disponible',
 *     body: 'El vet publicó el informe de Luna.',
 *     action_url: '/owner/pets/123?tab=records',
 *     metadata: { pet_id: '123', record_id: '456' },
 *   })
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import type { NotificationType } from './constants'

export interface NotificationPayload {
  recipient_id: string
  sender_id?: string | null
  type: NotificationType | string  // string para compatibilidad con tipos legacy
  title: string
  body: string
  action_url?: string | null
  metadata?: Record<string, unknown>
}

export function stripEmojis(text: string): string {
  if (!text) return ''
  return text
    .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{27BF}\u{1F000}-\u{1F0FF}\u{1F100}-\u{1F1FF}\u{1F200}-\u{1F2FF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{1F900}-\u{1F9FF}\u{1F500}-\u{1F5FF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{2460}-\u{24FF}\u{25A0}-\u{25FF}\u{2B50}\u{2E80}-\u{2FDF}\u{3000}-\u{303F}]/gu, '')
    .replace(/[📅⚡✅❌📞📹🥗✨💡🚫🚨🐾🐶🐱🩺🏥💉🧬💊🎈🎁🎉📣🔔🔘]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Inserta una notificación verificando que el destinatario tenga las notificaciones habilitadas.
 * Es non-blocking: nunca lanza, solo loguea errores en consola.
 *
 * @param admin - Admin Supabase client (service role)
 * @param payload - Datos de la notificación
 * @returns true si se insertó correctamente, false si se omitió o falló
 */
export async function insertNotification(
  admin: SupabaseClient,
  payload: NotificationPayload
): Promise<boolean> {
  try {
    // Guard 1: verificar que el destinatario exista y tenga notificaciones habilitadas
    const { data: recipientProfile, error: profileErr } = await admin
      .from('profiles')
      .select('id, notifications_enabled')
      .eq('id', payload.recipient_id)
      .single()

    if (profileErr || !recipientProfile) {
      console.error('[insertNotification] Destinatario no encontrado:', payload.recipient_id, profileErr?.message)
      return false
    }

    // Guard 2: respetar preferencia del usuario
    // Si el campo no existe en la BD (null/undefined), se asume habilitado (opt-out, no opt-in)
    if (recipientProfile.notifications_enabled === false) {
      return false
    }

    // Insertar la notificación
    const { error: insertErr } = await admin
      .from('notifications')
      .insert({
        recipient_id: payload.recipient_id,
        sender_id:    payload.sender_id ?? null,
        type:         payload.type,
        title:        stripEmojis(payload.title),
        body:         stripEmojis(payload.body),
        action_url:   payload.action_url ?? null,
        metadata:     payload.metadata ?? {},
      })

    if (insertErr) {
      console.error('[insertNotification] Error al insertar:', insertErr.message, { type: payload.type, recipient: payload.recipient_id })
      return false
    }

    return true
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[insertNotification] Excepción inesperada:', msg)
    return false
  }
}

/**
 * Versión batch: inserta múltiples notificaciones respetando notifications_enabled de cada destinatario.
 * Útil para alertas de emergencia que van a varios vets.
 *
 * @param admin - Admin Supabase client
 * @param payloads - Array de payloads a insertar
 * @returns Número de notificaciones insertadas correctamente
 */
export async function insertNotifications(
  admin: SupabaseClient,
  payloads: NotificationPayload[]
): Promise<number> {
  if (payloads.length === 0) return 0

  try {
    // Obtener todos los destinatarios únicos de una sola query
    const recipientIds = [...new Set(payloads.map(p => p.recipient_id))]
    const { data: profiles, error: profilesErr } = await admin
      .from('profiles')
      .select('id, notifications_enabled')
      .in('id', recipientIds)

    if (profilesErr) {
      console.error('[insertNotifications] Error al consultar destinatarios:', profilesErr.message)
      return 0
    }

    const enabledIds = new Set(
      (profiles ?? [])
        .filter(p => p.notifications_enabled !== false)
        .map(p => p.id)
    )

    const toInsert = payloads
      .filter(p => enabledIds.has(p.recipient_id))
      .map(p => ({
        recipient_id: p.recipient_id,
        sender_id:    p.sender_id ?? null,
        type:         p.type,
        title:        stripEmojis(p.title),
        body:         stripEmojis(p.body),
        action_url:   p.action_url ?? null,
        metadata:     p.metadata ?? {},
      }))

    if (toInsert.length === 0) return 0

    const { error } = await admin.from('notifications').insert(toInsert)
    if (error) {
      console.error('[insertNotifications] Error en batch insert:', error.message)
      return 0
    }

    return toInsert.length
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[insertNotifications] Excepción inesperada:', msg)
    return 0
  }
}
