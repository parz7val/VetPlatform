/**
 * Módulo Criptográfico de Cifrado AES-256-GCM para URLs y Parámetros Sensibles en VetPlatform
 * 
 * Convierte objetos de parámetros (?vet_id=...&pet_id=...&email=...) en un token opaco y comprimido:
 * ?data=eJxdj8sKwj... (URL-Safe Base64)
 */

import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'crypto'

function getDerivedKey(): Buffer {
  const secret = process.env.URL_ENCRYPTION_SECRET
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('[url-crypto] FATAL: Variable URL_ENCRYPTION_SECRET no definida en entorno de producción.')
    }
    return createHash('sha256').update('vetplatform-dev-url-encryption-secret-default-key-32').digest()
  }
  if (secret.length < 32 && process.env.NODE_ENV === 'production') {
    throw new Error('[url-crypto] FATAL: URL_ENCRYPTION_SECRET debe poseer al menos 32 caracteres en producción.')
  }
  return createHash('sha256').update(secret).digest()
}

/**
 * Cifra un objeto de parámetros o string en un token URL-Safe cifrado con AES-256-GCM
 */
export function encryptUrlData(payload: Record<string, any> | string): string {
  try {
    const jsonStr = typeof payload === 'string' ? payload : JSON.stringify(payload)
    const iv = randomBytes(12) // 96-bit IV recomendado para AES-GCM
    const key = getDerivedKey()
    const cipher = createCipheriv('aes-256-gcm', key, iv)

    let encrypted = cipher.update(jsonStr, 'utf8', 'hex')
    encrypted += cipher.final('hex')
    const authTag = cipher.getAuthTag().toString('hex')

    // Combinar iv:authTag:encrypted payload
    const combined = `${iv.toString('hex')}:${authTag}:${encrypted}`

    // Convertir a URL-Safe Base64 (sin +, / o =)
    return Buffer.from(combined)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')
  } catch (error) {
    if (process.env.NODE_ENV === 'production' && !process.env.URL_ENCRYPTION_SECRET) {
      throw error
    }
    console.error('[url-crypto] Error encrypting URL payload:', error)
    return ''
  }
}

/**
 * Descifra un token URL-Safe en su objeto de parámetros original T.
 * Retorna null si el token fue manipulado, está corrupto o es inválido.
 */
export function decryptUrlData<T = Record<string, any>>(token: string): T | null {
  if (!token || typeof token !== 'string') return null

  try {
    // Normalizar Base64URL a Base64 estándar
    let base64 = token.replace(/-/g, '+').replace(/_/g, '/')
    while (base64.length % 4 !== 0) {
      base64 += '='
    }

    const combined = Buffer.from(base64, 'base64').toString('utf8')
    const parts = combined.split(':')

    if (parts.length !== 3) return null

    const [ivHex, authTagHex, encryptedHex] = parts
    const iv = Buffer.from(ivHex, 'hex')
    const authTag = Buffer.from(authTagHex, 'hex')
    const key = getDerivedKey()

    const decipher = createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAuthTag(authTag)

    let decrypted = decipher.update(encryptedHex, 'hex', 'utf8')
    decrypted += decipher.final('utf8')

    try {
      return JSON.parse(decrypted) as T
    } catch {
      return decrypted as unknown as T
    }
  } catch {
    // Si la clave no coincide o el token fue alterado, falla de forma silenciosa e inofensiva
    return null
  }
}

/**
 * Helper para empaquetar o desempaquetar parámetros en componentes Next.js
 * Permite tolerancia doble: si viene `?data=XYZ` descifra AES; si viene parámetro plano lo acepta.
 */
export function parseEncryptedOrRawParams<T extends Record<string, any>>(
  searchParams: {
    get: (key: string) => string | null
    forEach?: (cb: (value: string, key: string) => void) => void
    entries?: () => IterableIterator<[string, string]>
  } | Record<string, string | undefined>
): Partial<T> {
  const getParam = (key: string): string | null => {
    if (searchParams && typeof searchParams.get === 'function') {
      return searchParams.get(key)
    }
    return (searchParams as Record<string, string | undefined>)[key] ?? null
  }

  // 1. Intentar descifrar token `data` o `p`
  const encryptedToken = getParam('data') || getParam('p')
  if (encryptedToken) {
    const decrypted = decryptUrlData<T>(encryptedToken)
    if (decrypted && typeof decrypted === 'object') {
      return decrypted
    }
  }

  // 2. Fallback a parámetros en texto plano si no viene cifrado
  const rawResult: Record<string, any> = {}

  if (searchParams && typeof searchParams.forEach === 'function') {
    searchParams.forEach((value, key) => {
      if (key !== 'data' && key !== 'p') {
        rawResult[key] = value
      }
    })
  } else if (searchParams && typeof searchParams.entries === 'function') {
    for (const [key, value] of searchParams.entries()) {
      if (key !== 'data' && key !== 'p') {
        rawResult[key] = value
      }
    }
  } else if (searchParams && typeof searchParams === 'object') {
    Object.entries(searchParams).forEach(([key, val]) => {
      if (key !== 'data' && key !== 'p' && val && typeof val === 'string') {
        rawResult[key] = val
      }
    })
  }

  return rawResult as Partial<T>
}
