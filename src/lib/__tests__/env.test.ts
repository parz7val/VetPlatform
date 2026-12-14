import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  isProductionSupabaseUrl,
  isLocalSupabaseUrl,
  isLocalEnvironment,
  isProductionEnvironment,
  assertNotProduction,
} from '@/lib/env'

describe('Environment Awareness & Production Shielding', () => {
  const originalEnv = process.env

  beforeEach(() => {
    vi.resetModules()
    process.env = { ...originalEnv }
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    process.env = originalEnv
  })

  it('correctly detects production and local Supabase URLs', () => {
    expect(isProductionSupabaseUrl('https://your-project.supabase.co')).toBe(true)
    expect(isProductionSupabaseUrl('http://127.0.0.1:54321')).toBe(false)
    expect(isLocalSupabaseUrl('http://127.0.0.1:54321')).toBe(true)
    expect(isLocalSupabaseUrl('http://localhost:54321')).toBe(true)
    expect(isLocalSupabaseUrl('https://your-project.supabase.co')).toBe(false)
  })

  it('identifies local environment when running under development or test', () => {
    vi.stubEnv('NODE_ENV', 'development')
    expect(isLocalEnvironment()).toBe(true)

    vi.stubEnv('NODE_ENV', 'test')
    expect(isLocalEnvironment()).toBe(true)
  })

  it('identifies production environment and throws error with assertNotProduction', () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://your-project.supabase.co')

    expect(isProductionEnvironment()).toBe(true)
    expect(() => assertNotProduction('resetDatabaseTestMock')).toThrowError(/\[ProductionShield\] Operación bloqueada/)
  })

  it('allows safe execution in local environment with assertNotProduction', () => {
    vi.stubEnv('NODE_ENV', 'test')
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321')

    expect(() => assertNotProduction('seedLocalData')).not.toThrow()
  })
})
