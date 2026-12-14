/**
 * Formatea un objeto de evento como payload válido para Server-Sent Events (SSE).
 *
 * Formato estándar SSE:
 *   data: <JSON>\n\n
 *
 * El doble salto de línea al final es obligatorio según el estándar W3C EventSource.
 */
export function buildSsePayload(event: unknown): string {
  return `data: ${JSON.stringify(event)}\n\n`
}

/**
 * Valida que un ownerId sea una cadena no vacía antes de suscribirlo
 * a un canal SSE. Previene canales abiertos sin autenticación.
 *
 * @returns true si el ownerId es válido, false en caso contrario
 */
export function validateSseOwner(ownerId: string | null | undefined): boolean {
  return typeof ownerId === 'string' && ownerId.trim().length > 0
}

import { redis } from '@/lib/redis'

/**
 * Obtiene y desapila eventos pendientes para un owner desde su cola efímera en Redis.
 *
 * @param ownerId - ID del tutor
 * @returns Lista de eventos parseados de JSON
 */
export async function fetchOwnerPendingEvents(ownerId: string): Promise<unknown[]> {
  if (!validateSseOwner(ownerId)) return []
  const queueKey = `pf:events:owner:${ownerId}`
  try {
    const rawEvents = await redis.lpop<string>(queueKey, 10)
    if (!rawEvents) return []
    const list = Array.isArray(rawEvents) ? rawEvents : [rawEvents]
    return list.map(item => {
      try {
        return typeof item === 'string' ? JSON.parse(item) : item
      } catch {
        return item
      }
    })
  } catch {
    return []
  }
}

