/**
 * Autenticación/autorización del asistente de voz para pet_owner.
 *
 * Separa la parte pura (decisión, testeable) del wrapper con I/O (Supabase).
 */

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isVoiceAssistantEnabled, evaluateVoiceAccess } from './policy'
import type { VoiceAccessDecision } from './policy'

export interface OwnerVoiceProfile {
  id: string
  role: string
  full_name: string | null
}

export type VoiceAuthResult =
  | { ok: true; userId: string; profile: OwnerVoiceProfile }
  | { ok: false; decision: VoiceAccessDecision }

/**
 * Resuelve el acceso de voz de forma end-to-end: feature flag → sesión → rol.
 * Devuelve el perfil del owner cuando el acceso es válido.
 *
 * Fail-closed: cualquier error inesperado al resolver el perfil se traduce en
 * denegación (403) en lugar de conceder acceso.
 */
export const resolveVoiceOwner = async (): Promise<VoiceAuthResult> => {
  const featureEnabled = isVoiceAssistantEnabled(
    process.env.VOICE_ASSISTANT_ENABLED,
  )

  // Corto-circuito: si la feature está apagada no tocamos la sesión.
  if (!featureEnabled) {
    return {
      ok: false,
      decision: evaluateVoiceAccess({
        featureEnabled,
        isAuthenticated: false,
        role: null,
      }),
    }
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return {
        ok: false,
        decision: evaluateVoiceAccess({
          featureEnabled,
          isAuthenticated: false,
          role: null,
        }),
      }
    }

    const admin = createAdminClient()
    const { data: profile, error } = await admin
      .from('profiles')
      .select('id, role, full_name')
      .eq('user_id', user.id)
      .single()

    if (error || !profile) {
      return {
        ok: false,
        decision: evaluateVoiceAccess({
          featureEnabled,
          isAuthenticated: true,
          role: null,
        }),
      }
    }

    const decision = evaluateVoiceAccess({
      featureEnabled,
      isAuthenticated: true,
      role: profile.role,
    })

    if (!decision.allowed) {
      return { ok: false, decision }
    }

    return {
      ok: true,
      userId: user.id,
      profile: {
        id: profile.id,
        role: profile.role,
        full_name: profile.full_name ?? null,
      },
    }
  } catch (err) {
    console.error('[voice/auth] Error resolviendo owner (fail-closed):', err)
    return {
      ok: false,
      decision: { allowed: false, reason: 'forbidden_role', status: 403 },
    }
  }
}

/**
 * Comparación en tiempo constante para el secreto interno del worker.
 * Evita fugas por timing. Pura y testeable.
 */
export const timingSafeEqualStr = (a: string, b: string): boolean => {
  if (typeof a !== 'string' || typeof b !== 'string') return false
  if (a.length !== b.length) return false
  let mismatch = 0
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return mismatch === 0
}

/**
 * Valida el secreto compartido del endpoint interno de RAG. Fail-closed: si el
 * secreto del servidor no está configurado o no coincide, deniega.
 */
export const isValidInternalSecret = (
  provided: string | null | undefined,
  expected: string | null | undefined,
): boolean => {
  if (!expected || !provided) return false
  return timingSafeEqualStr(provided, expected)
}
