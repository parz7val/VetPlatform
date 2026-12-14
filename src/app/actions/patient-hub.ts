'use server'

/**
 * Patient Hub — Thin Controller (Server Action)
 *
 * Patrón Controller-Service:
 *  - Esta capa SOLO re-exporta la llamada al servicio como Server Action.
 *  - Toda la lógica de negocio reside en src/services/patient-hub.ts.
 */
import { getPatientHubData as getPatientHubDataService } from '@/services/patient-hub'

export async function getPatientHubData() {
  return getPatientHubDataService()
}

