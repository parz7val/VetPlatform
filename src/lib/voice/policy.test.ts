import { describe, it, expect } from 'vitest'
import {
  evaluateVoiceAccess,
  isAllowedVoiceRole,
  isVoiceAssistantEnabled,
  resolveTokenTtlSeconds,
} from './policy'
import {
  VOICE_TOKEN_TTL_DEFAULT_SECONDS,
  VOICE_TOKEN_TTL_MAX_SECONDS,
  VOICE_TOKEN_TTL_MIN_SECONDS,
} from './config'

describe('isVoiceAssistantEnabled', () => {
  it('acepta valores truthy comunes (case-insensitive)', () => {
    for (const v of ['true', 'TRUE', '1', 'on', ' On ']) {
      expect(isVoiceAssistantEnabled(v)).toBe(true)
    }
  })

  it('es fail-closed ante valores falsy o desconocidos', () => {
    for (const v of [undefined, null, '', 'false', '0', 'off', 'yes']) {
      expect(isVoiceAssistantEnabled(v)).toBe(false)
    }
  })
})

describe('isAllowedVoiceRole', () => {
  it('sólo permite pet_owner', () => {
    expect(isAllowedVoiceRole('pet_owner')).toBe(true)
  })

  it('rechaza otros roles y valores nulos', () => {
    for (const r of ['veterinarian', 'superadmin', 'owner', '', null, undefined]) {
      expect(isAllowedVoiceRole(r)).toBe(false)
    }
  })
})

describe('evaluateVoiceAccess', () => {
  it('deniega con 404 si la feature está apagada (no revela nada)', () => {
    const d = evaluateVoiceAccess({
      featureEnabled: false,
      isAuthenticated: true,
      role: 'pet_owner',
    })
    expect(d).toEqual({ allowed: false, reason: 'feature_disabled', status: 404 })
  })

  it('deniega con 401 si no está autenticado', () => {
    const d = evaluateVoiceAccess({
      featureEnabled: true,
      isAuthenticated: false,
      role: null,
    })
    expect(d).toEqual({ allowed: false, reason: 'unauthenticated', status: 401 })
  })

  it('deniega con 403 si el rol no es pet_owner', () => {
    const d = evaluateVoiceAccess({
      featureEnabled: true,
      isAuthenticated: true,
      role: 'veterinarian',
    })
    expect(d).toEqual({ allowed: false, reason: 'forbidden_role', status: 403 })
  })

  it('permite a un pet_owner autenticado con la feature activa', () => {
    const d = evaluateVoiceAccess({
      featureEnabled: true,
      isAuthenticated: true,
      role: 'pet_owner',
    })
    expect(d).toEqual({ allowed: true, reason: 'ok', status: 200 })
  })

  it('prioriza la feature flag sobre autenticación y rol', () => {
    const d = evaluateVoiceAccess({
      featureEnabled: false,
      isAuthenticated: false,
      role: null,
    })
    expect(d.reason).toBe('feature_disabled')
  })
})

describe('resolveTokenTtlSeconds', () => {
  it('devuelve el TTL por defecto cuando no se solicita nada', () => {
    expect(resolveTokenTtlSeconds()).toBe(VOICE_TOKEN_TTL_DEFAULT_SECONDS)
  })

  it('devuelve el TTL por defecto ante valores no numéricos', () => {
    expect(resolveTokenTtlSeconds(Number.NaN)).toBe(VOICE_TOKEN_TTL_DEFAULT_SECONDS)
    expect(resolveTokenTtlSeconds(Infinity)).toBe(VOICE_TOKEN_TTL_DEFAULT_SECONDS)
  })

  it('hace clamp por debajo del mínimo (2 min)', () => {
    expect(resolveTokenTtlSeconds(30)).toBe(VOICE_TOKEN_TTL_MIN_SECONDS)
  })

  it('hace clamp por encima del máximo (5 min)', () => {
    expect(resolveTokenTtlSeconds(9999)).toBe(VOICE_TOKEN_TTL_MAX_SECONDS)
  })

  it('respeta un valor dentro del rango', () => {
    expect(resolveTokenTtlSeconds(180)).toBe(180)
  })

  it('mantiene el rango entre 120 y 300 segundos', () => {
    expect(VOICE_TOKEN_TTL_MIN_SECONDS).toBe(120)
    expect(VOICE_TOKEN_TTL_MAX_SECONDS).toBe(300)
  })
})
