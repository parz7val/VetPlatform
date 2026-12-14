import { redis } from '@/lib/redis'

/**
 * Payload de un evento de cita confirmada publicado en Redis.
 * Todos los campos son serializables a JSON.
 */
export interface AppointmentConfirmedPayload {
  ownerId: string
  appointmentId: string
  petName: string
  vetName: string
  appointmentDate: string
  appointmentTime: string
  isVirtual: boolean
  conversationId?: string
}

/**
 * Publica un evento de cita confirmada en el canal Redis del owner.
 *
 * Canal: `pf:appointments:{ownerId}`
 *
 * Fail-open: si Redis no está disponible, la función retorna sin lanzar
 * excepción. El flujo de confirmación de citas no depende de la disponibilidad
 * de Redis para completarse correctamente.
 */
export async function publishAppointmentConfirmed(payload: AppointmentConfirmedPayload): Promise<void> {
  try {
    const channel = `pf:appointments:${payload.ownerId}`
    const queueKey = `pf:events:owner:${payload.ownerId}`
    const message = JSON.stringify({ type: 'appointment_confirmed', ...payload })

    await Promise.all([
      redis.publish(channel, message),
      redis.rpush(queueKey, message).then(() => redis.expire(queueKey, 60)),
    ])
  } catch {
    // Fail-open: un error en Redis no debe interrumpir el flujo de la cita
  }
}

