/**
 * VetPlatform Platform — Detección y Blindaje de Entorno (Environment Awareness & Shielding)
 * Garantiza que las ejecuciones de tests, migraciones y utilidades locales nunca
 * impacten ni muten recursos o bases de datos de producción en la nube.
 */

export type Environment = 'development' | 'test' | 'staging' | 'production'

/**
 * Determina si la URL actual de Supabase apunta al clúster productivo en la nube (*.supabase.co).
 */
export function isProductionSupabaseUrl(url: string | undefined): boolean {
  if (!url) return false
  return url.includes('.supabase.co') && !url.includes('localhost') && !url.includes('127.0.0.1')
}

/**
 * Determina si la URL actual de Supabase apunta a una instancia local de desarrollo (Supabase CLI).
 */
export function isLocalSupabaseUrl(url: string | undefined): boolean {
  if (!url) return false
  return url.includes('127.0.0.1') || url.includes('localhost')
}

/**
 * Retorna true si la plataforma se está ejecutando en un entorno local (desarrollo o testing).
 */
export function isLocalEnvironment(): boolean {
  const nodeEnv = process.env.NODE_ENV
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL

  if (nodeEnv === 'development' || nodeEnv === 'test') {
    return true
  }

  if (isLocalSupabaseUrl(supabaseUrl)) {
    return true
  }

  return false
}

/**
 * Retorna true si la plataforma se está ejecutando en entorno de producción o apunta a la nube.
 */
export function isProductionEnvironment(): boolean {
  return process.env.NODE_ENV === 'production' || isProductionSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL)
}

/**
 * Escudo de Protección de Producción:
 * Bloquea cualquier operación potencialmente destructiva o de prueba si se detecta que
 * el entorno o la base de datos configurada apunta a la nube de producción.
 */
export function assertNotProduction(actionName: string): void {
  if (isProductionEnvironment()) {
    throw new Error(
      `[ProductionShield] Operación bloqueada: "${actionName}" no está permitida en entorno de producción ni contra bases de datos en la nube.`
    )
  }
}
