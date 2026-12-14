/**
 * Servicio de Seguridad de URLs en VetPlatform (SOLID - Single Responsibility & Dependency Inversion)
 * 
 * Capa de abstracción para el cifrado/descifrado simétrico AES-256-GCM y validación defensiva con Zod.
 */

import { z } from 'zod'
import { encryptUrlData, decryptUrlData } from '@/lib/security/url-crypto'

export interface IUrlSecurityService {
  encryptPayload<T extends Record<string, any>>(payload: T): string
  decryptPayload<T extends Record<string, any>>(token: string, schema?: z.ZodSchema<T>): T | null
}

export class UrlSecurityService implements IUrlSecurityService {
  /**
   * Cifra un objeto de datos de URL en un token URL-Safe AES-256-GCM
   */
  public encryptPayload<T extends Record<string, any>>(payload: T): string {
    if (!payload || typeof payload !== 'object') return ''
    return encryptUrlData(payload)
  }

  /**
   * Descifra un token URL-Safe y lo valida defensivamente contra un esquema Zod si se proporciona.
   * Garantiza 0 fallos de lógica al retornar null ante cualquier inconsistencia o datos malformados.
   */
  public decryptPayload<T extends Record<string, any>>(token: string, schema?: z.ZodSchema<T>): T | null {
    if (!token || typeof token !== 'string') return null

    const decrypted = decryptUrlData<T>(token)
    if (!decrypted || typeof decrypted !== 'object') return null

    if (schema) {
      const validationResult = schema.safeParse(decrypted)
      if (!validationResult.success) {
        console.warn('[UrlSecurityService] Validation failed for decrypted payload:', validationResult.error.format())
        return null
      }
      return validationResult.data
    }

    return decrypted
  }
}

// Instancia singleton para inyección en el patrón BFF
export const urlSecurityService = new UrlSecurityService()
