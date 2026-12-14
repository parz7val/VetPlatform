import { redis } from '@/lib/redis'

/**
 * Tiempo de vida (en segundos) de la clave de deduplicación.
 * Cualquier evento con el mismo `appointmentId` + `eventType` publicado
 * dentro de esta ventana se descartará como duplicado.
 */
const DEDUP_TTL_SECONDS = 30

/**
 * Verifica si un evento Pub/Sub ya fue procesado recientemente.
 *
 * Usa una clave con TTL corto en Redis para detectar duplicados dentro
 * de una ventana de 30 segundos. Esto protege contra fanout doble o
 * reintentos automáticos del publisher.
 *
 * Formato de clave: `pf:dedup:{eventType}:{appointmentId}`
 *
 * Fail-open: si Redis falla o no está configurado, se asume que el evento
 * es nuevo (retorna true) para no bloquear el flujo de notificaciones.
 *
 * @param appointmentId - ID único de la cita
 * @param eventType - Tipo de evento (e.g., 'appointment_confirmed', 'record_published')
 * @returns true si el evento es nuevo y debe procesarse, false si es un duplicado
 */
export async function deduplicateEvent(appointmentId: string, eventType: string): Promise<boolean> {
  const key = `pf:dedup:${eventType}:${appointmentId}`
  try {
    const existing = await redis.get(key)
    if (existing) return false
    await redis.setex(key, DEDUP_TTL_SECONDS, '1')
    return true
  } catch {
    // Fail-open: si Redis no responde, procesamos el evento para no bloquear notificaciones
    return true
  }
}
