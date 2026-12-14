'use server'

/**
 * Schedules — Thin Controller (Server Action)
 *
 * Patrón Controller-Service:
 *  - Esta capa SOLO llama al servicio de dominio y ejecuta revalidatePath.
 *  - Toda la lógica de negocio y seguridad Anti-IDOR reside en src/services/schedules.service.ts.
 */
import { revalidatePath } from 'next/cache'
import {
  upsertScheduleBlock as svcUpsertScheduleBlock,
  toggleScheduleActive as svcToggleScheduleActive,
  deleteScheduleBlock as svcDeleteScheduleBlock,
  type ScheduleBlockInput
} from '@/services/schedules.service'

export async function upsertScheduleBlockAction(
  input: ScheduleBlockInput,
  vetProfileId: string,
  scheduleId?: string
) {
  const result = await svcUpsertScheduleBlock(input, vetProfileId, scheduleId)
  if (result.success) {
    revalidatePath('/vet/appointments/schedule')
  }
  return result
}

export async function toggleScheduleActiveAction(scheduleId: string) {
  const result = await svcToggleScheduleActive(scheduleId)
  if (result.success) {
    revalidatePath('/vet/appointments/schedule')
  }
  return result
}

export async function deleteScheduleBlockAction(scheduleId: string) {
  const result = await svcDeleteScheduleBlock(scheduleId)
  if (result.success) {
    revalidatePath('/vet/appointments/schedule')
  }
  return result
}
