'use server'

/**
 * Patients — Thin Controller (Server Action)
 *
 * Patrón Controller-Service:
 *  - Esta capa SOLO llama al servicio de dominio y ejecuta revalidatePath.
 *  - Toda la lógica de negocio y seguridad Anti-IDOR reside en
 *    src/services/owner/patients.service.ts.
 */
import { revalidatePath } from 'next/cache'
import {
  revokeInvitation     as svcRevokeInvitation,
  cancelAccessRequest  as svcCancelAccessRequest,
  toggleVetAffiliation as svcToggleVetAffiliation,
  requestTutorAccess   as svcRequestTutorAccess,
  createPetManual      as svcCreatePetManual,
  type CreatePetManualInput,
} from '@/services/owner/patients.service'

export async function revokeInvitationAction(invitationId: string) {
  const result = await svcRevokeInvitation(invitationId)
  if (result.success) {
    revalidatePath('/vet/patients')
  }
  return result
}

export async function cancelAccessRequestAction(requestId: string) {
  const result = await svcCancelAccessRequest(requestId)
  if (result.success) {
    revalidatePath('/vet/patients')
  }
  return result
}

export async function toggleVetAffiliationAction(vetId: string, nextState: boolean) {
  const result = await svcToggleVetAffiliation(vetId, nextState)
  if (result.success) {
    revalidatePath('/directorio')
    revalidatePath('/owner/dashboard')
    revalidatePath(`/directorio/vets/${vetId}`)
    revalidatePath('/owner/settings')
    revalidatePath('/owner/pets', 'layout')
  }
  return result
}

export async function requestTutorAccessAction(tutorId: string) {
  const result = await svcRequestTutorAccess(tutorId)
  if (result.success) {
    revalidatePath('/vet/patients')
  }
  return result
}

export async function createPetManualAction(input: CreatePetManualInput) {
  const result = await svcCreatePetManual(input)
  if (result.success) {
    revalidatePath('/vet/pets')
    revalidatePath('/vet/patients')
  }
  return result
}
