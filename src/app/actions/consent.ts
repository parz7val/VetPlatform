'use server'

/**
 * Consent — Thin Controller (Server Action)
 *
 * Patrón Controller-Service:
 *  - Esta capa SOLO llama al servicio de dominio y ejecuta revalidatePath.
 *  - Toda la lógica de negocio y seguridad Anti-IDOR reside en
 *    src/services/owner/consent.service.ts.
 */
import { revalidatePath } from 'next/cache'
import {
  grantMedicalConsent   as svcGrantMedicalConsent,
  revokeMedicalConsent  as svcRevokeMedicalConsent,
  getMedicalConsents    as svcGetMedicalConsents,
  approveAccessRequest  as svcApproveAccessRequest,
  rejectAccessRequest   as svcRejectAccessRequest,
  getPendingAccessRequests as svcGetPendingAccessRequests,
  type GrantConsentInput,
  type RevokeConsentInput
} from '@/services/owner/consent.service'

export async function grantMedicalConsentAction(input: GrantConsentInput) {
  const result = await svcGrantMedicalConsent(input)
  if (result.success) {
    revalidatePath('/owner/settings')
    revalidatePath('/owner/pets', 'layout')
    revalidatePath('/vet/patients')
  }
  return result
}

export async function revokeMedicalConsentAction(input: RevokeConsentInput) {
  const result = await svcRevokeMedicalConsent(input)
  if (result.success) {
    revalidatePath('/owner/settings')
    revalidatePath('/owner/pets', 'layout')
    revalidatePath('/vet/patients')
  }
  return result
}

export async function getMedicalConsentsAction() {
  return svcGetMedicalConsents()
}

export async function approveAccessRequestAction(requestId: string, petIds: string[]) {
  const result = await svcApproveAccessRequest(requestId, petIds)
  if (result.success) {
    revalidatePath('/owner/notifications')
    revalidatePath('/owner/settings')
  }
  return result
}

export async function rejectAccessRequestAction(requestId: string) {
  const result = await svcRejectAccessRequest(requestId)
  if (result.success) {
    revalidatePath('/owner/notifications')
    revalidatePath('/owner/settings')
  }
  return result
}

export async function getPendingAccessRequestsAction(tutorProfileId?: string) {
  return svcGetPendingAccessRequests(tutorProfileId)
}

