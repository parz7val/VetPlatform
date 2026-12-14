'use server'

/**
 * Team — Thin Controller (Server Action)
 *
 * Patrón Controller-Service:
 *  - Esta capa SOLO autentica, llama al servicio y ejecuta revalidatePath.
 *  - Toda la lógica de negocio reside en src/services/team.ts.
 *  - Los consumidores (componentes React) NO necesitan cambiar sus imports.
 */
import { revalidatePath } from 'next/cache'
import {
  searchVeterinarians as svcSearchVeterinarians,
  connectVeterinarian as svcConnectVeterinarian,
  startColleagueChat   as svcStartColleagueChat,
} from '@/services/team'

export async function searchVeterinariansAction(rawQueryStr: unknown) {
  return svcSearchVeterinarians(rawQueryStr)
}

export async function connectVeterinarianAction(rawTargetVetId: unknown) {
  const result = await svcConnectVeterinarian(rawTargetVetId)
  if (result.success) {
    revalidatePath('/vet/equipo')
  }
  return result
}

export async function startColleagueChatAction(rawTargetVetId: unknown) {
  return svcStartColleagueChat(rawTargetVetId)
}
