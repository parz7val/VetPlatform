'use server'

/**
 * Appointments — Thin Controller (Server Action)
 *
 * Patrón Controller-Service:
 *  - Esta capa SOLO valida auth/contexto Next.js, llama al servicio y ejecuta revalidatePath.
 *  - Toda la lógica de negocio reside en src/services/appointments.service.ts.
 *  - Los consumidores (componentes React) NO necesitan cambiar sus imports.
 */
import { revalidatePath } from 'next/cache'
import { checkActionRateLimit } from '@/lib/rate-limit-action'
import {
  createAppointment   as svcCreateAppointment,
  cancelAppointment   as svcCancelAppointment,
  closeAppointment    as svcCloseAppointment,
  rescheduleAppointment as svcRescheduleAppointment,
  proposeRescheduleAppointment,
  respondRescheduleProposal,
} from '@/services/appointments.service'

const RATE_LIMIT_ERROR: any = { success: false, error: 'Límite de peticiones excedido. Espera un momento antes de reintentar.' }

/**
 * Revalida sistemáticamente todas las rutas dependientes de citas (dashboard, listados y detalle).
 * Esto resuelve la asimetría en la invalidación de caché cruzada (Tutor <-> Veterinario).
 */
function revalidateAppointmentCache(apptId?: string) {
  // Tutor
  revalidatePath('/owner/dashboard')
  revalidatePath('/owner/appointments')
  
  // Veterinario
  revalidatePath('/vet/dashboard')
  revalidatePath('/vet/appointments')
  revalidatePath('/vet/appointments/pending')
  
  if (apptId) {
    revalidatePath(`/owner/appointments/${apptId}`)
    revalidatePath(`/vet/appointments/${apptId}`)
    revalidatePath(`/vet/appointments/pending/${apptId}`)
  }
}

// ─────────────────────────────────────────────────────────────────
// Controller: createAppointment
// ─────────────────────────────────────────────────────────────────

export async function createAppointment(data: unknown) {
  if (!(await checkActionRateLimit('createAppointment'))) return RATE_LIMIT_ERROR
  const result = await svcCreateAppointment(data)
  if (result.success) {
    const newApptId = (result as any).appointmentId as string | undefined
    revalidateAppointmentCache(newApptId)
  }
  return result
}

// ─────────────────────────────────────────────────────────────────
// Controller: cancelAppointmentAction
// ─────────────────────────────────────────────────────────────────

export async function cancelAppointmentAction(apptId: string, reason?: string) {
  if (!(await checkActionRateLimit('cancelAppointment'))) return RATE_LIMIT_ERROR
  const result = await svcCancelAppointment(apptId, reason)
  if (result.success) {
    revalidateAppointmentCache(apptId)
  }
  return result
}

// ─────────────────────────────────────────────────────────────────
// Controller: closeAppointmentAction
// ─────────────────────────────────────────────────────────────────

export async function closeAppointmentAction(apptId: string) {
  if (!(await checkActionRateLimit('closeAppointment'))) return RATE_LIMIT_ERROR
  const result = await svcCloseAppointment(apptId)
  if (result.success) {
    revalidateAppointmentCache(apptId)
  }
  return result
}

// ─────────────────────────────────────────────────────────────────
// Controller: rescheduleAppointmentAction
// ─────────────────────────────────────────────────────────────────

export async function rescheduleAppointmentAction(apptId: string, date: string, time: string) {
  if (!(await checkActionRateLimit('rescheduleAppointment'))) return RATE_LIMIT_ERROR
  const result = await svcRescheduleAppointment(apptId, date, time)
  if (result.success) {
    revalidateAppointmentCache(apptId)
  }
  return result
}

export async function proposeRescheduleAction(apptId: string, date: string, time: string, reason?: string) {
  if (!(await checkActionRateLimit('proposeReschedule'))) return RATE_LIMIT_ERROR
  const result = await proposeRescheduleAppointment(apptId, date, time, reason)
  if (result.success) {
    revalidateAppointmentCache(apptId)
  }
  return result
}

export async function respondRescheduleAction(apptId: string, accept: boolean) {
  if (!(await checkActionRateLimit('respondReschedule'))) return RATE_LIMIT_ERROR
  const result = await respondRescheduleProposal(apptId, accept)
  if (result.success) {
    revalidateAppointmentCache(apptId)
  }
  return result
}
