'use server'

/**
 * Server Action / BFF Helper para Cifrado y Descifrado Seguro de URLs en VetPlatform
 */

import { urlSecurityService } from '@/services/security/url-security.service'

/**
 * Cifra un objeto de datos desde la capa de servidor (BFF)
 */
export async function encryptUrlPayloadAction<T extends Record<string, any>>(payload: T): Promise<string> {
  return urlSecurityService.encryptPayload(payload)
}

/**
 * Descifra un token desde la capa de servidor (BFF)
 */
export async function decryptUrlPayloadAction<T extends Record<string, any>>(token: string): Promise<T | null> {
  return urlSecurityService.decryptPayload<T>(token)
}
