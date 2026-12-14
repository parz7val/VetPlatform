import { createBrowserClient } from '@supabase/ssr'
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

/**
 * Retorna un canal limpio de Supabase Realtime, resolviendo el bug de StrictMode de React
 * donde se intenta registrar callbacks sobre un canal que ya inició su suscripción.
 */
export function getCleanChannel(supabase: SupabaseClient, name: string): RealtimeChannel {
  const realtimeTopic = `realtime:${name}`
  const existing = supabase.getChannels().find(
    (c: any) => c.topic === realtimeTopic || c.topic === name
  )

  if (existing) {
    // Intentar cancelar suscripción anterior de forma asíncrona en el servidor
    existing.unsubscribe()
    // Removerlo de inmediato de la lista de canales local para evitar hit en caché
    const client = (supabase as any).realtime
    if (client && typeof client._remove === 'function') {
      client._remove(existing)
    }
  }

  return supabase.channel(name)
}

