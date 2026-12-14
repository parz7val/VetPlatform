/**
 * Políticas puras (sin efectos) del asistente de voz.
 *
 * Se mantienen deterministas y libres de I/O para poder testearlas de forma
 * aislada y para razonar sobre el control de acceso en un único lugar.
 */

import {
  VOICE_TOKEN_TTL_DEFAULT_SECONDS,
  VOICE_TOKEN_TTL_MAX_SECONDS,
  VOICE_TOKEN_TTL_MIN_SECONDS,
} from './config'

/** Rol que puede usar el asistente de voz. */
export const VOICE_ALLOWED_ROLE = 'pet_owner' as const

export type VoiceAccessReason =
  | 'ok'
  | 'feature_disabled'
  | 'unauthenticated'
  | 'forbidden_role'

export interface VoiceAccessDecision {
  allowed: boolean
  reason: VoiceAccessReason
  /** Código HTTP sugerido para la respuesta. */
  status: number
}

/**
 * Determina si el flag de feature está activo. Fail-closed: cualquier valor
 * distinto de "true"/"1"/"on" (case-insensitive) deja la feature desactivada.
 */
export const isVoiceAssistantEnabled = (
  flag: string | undefined | null,
): boolean => {
  if (!flag) return false
  const normalized = flag.trim().toLowerCase()
  return normalized === 'true' || normalized === '1' || normalized === 'on'
}

/** Comprueba que el rol del perfil sea exactamente pet_owner. */
export const isAllowedVoiceRole = (
  role: string | undefined | null,
): boolean => role === VOICE_ALLOWED_ROLE

interface VoiceAccessInput {
  /** Resultado de isVoiceAssistantEnabled(process.env.VOICE_ASSISTANT_ENABLED). */
  featureEnabled: boolean
  /** true si hay una sesión de usuario autenticada. */
  isAuthenticated: boolean
  /** Rol del perfil autenticado (o null si no hay perfil). */
  role: string | undefined | null
}

/**
 * Decisión de acceso combinada. El orden importa: primero la feature flag
 * (no revelamos nada si está apagada), luego autenticación, luego rol.
 */
export const evaluateVoiceAccess = ({
  featureEnabled,
  isAuthenticated,
  role,
}: VoiceAccessInput): VoiceAccessDecision => {
  if (!featureEnabled) {
    return { allowed: false, reason: 'feature_disabled', status: 404 }
  }
  if (!isAuthenticated) {
    return { allowed: false, reason: 'unauthenticated', status: 401 }
  }
  if (!isAllowedVoiceRole(role)) {
    return { allowed: false, reason: 'forbidden_role', status: 403 }
  }
  return { allowed: true, reason: 'ok', status: 200 }
}

/**
 * Ajusta (clamp) el TTL solicitado al rango permitido [2 min, 5 min].
 * Valores no numéricos o ausentes → TTL por defecto.
 */
export const resolveTokenTtlSeconds = (requested?: number): number => {
  if (typeof requested !== 'number' || !Number.isFinite(requested)) {
    return VOICE_TOKEN_TTL_DEFAULT_SECONDS
  }
  const floored = Math.floor(requested)
  if (floored < VOICE_TOKEN_TTL_MIN_SECONDS) return VOICE_TOKEN_TTL_MIN_SECONDS
  if (floored > VOICE_TOKEN_TTL_MAX_SECONDS) return VOICE_TOKEN_TTL_MAX_SECONDS
  return floored
}
