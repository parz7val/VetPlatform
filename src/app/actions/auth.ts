'use server'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

export async function logoutAction() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/auth/login')
}

export interface AuthSessionUser {
  id: string
  email: string
  name: string
  role: string
  avatar_url: string
}

export async function signInAction(email: string, password: string): Promise<{
  success: boolean
  user?: AuthSessionUser
  error?: string
}> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) return { success: false, error: error.message }
    if (!data.user) return { success: false, error: 'Usuario no encontrado' }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role, full_name, avatar_url')
      .eq('user_id', data.user.id)
      .maybeSingle()

    return {
      success: true,
      user: {
        id: data.user.id,
        email: data.user.email || email,
        name: profile?.full_name || data.user.user_metadata?.full_name || email,
        role: profile?.role || data.user.user_metadata?.role || 'pet_owner',
        avatar_url: profile?.avatar_url || '',
      }
    }
  } catch (err: unknown) {
    const isConnRefused = (err as any)?.cause?.code === 'ECONNREFUSED' || (err as Error)?.message?.includes('fetch failed')
    const msg = isConnRefused
      ? 'No se pudo conectar con el servidor de autenticación. Por favor, intenta de nuevo.'
      : (err instanceof Error ? err.message : 'Error al iniciar sesión')
    return { success: false, error: msg }
  }
}

export async function getCurrentUserSessionAction(): Promise<{
  authenticated: boolean
  user?: AuthSessionUser
}> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { authenticated: false }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role, full_name, avatar_url')
      .eq('user_id', user.id)
      .maybeSingle()

    return {
      authenticated: true,
      user: {
        id: user.id,
        email: user.email || '',
        name: profile?.full_name || user.user_metadata?.full_name || user.email || '',
        role: profile?.role || user.user_metadata?.role || 'pet_owner',
        avatar_url: profile?.avatar_url || '',
      }
    }
  } catch {
    return { authenticated: false }
  }
}

export async function getCurrentProfileIdAction(): Promise<string | null> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return null
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', user.id)
      .maybeSingle()
    return profile?.id ?? null
  } catch {
    return null
  }
}

