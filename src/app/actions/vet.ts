'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'

export async function setVetAvailabilityAction(available: boolean): Promise<{
  success: boolean
  is_available?: boolean
  error?: string
}> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autorizado' }

    const admin = createAdminClient()
    const { data: profile } = await admin
      .from('profiles')
      .select('id, role')
      .eq('user_id', user.id)
      .single()

    if (!profile) return { success: false, error: 'Perfil no encontrado' }

    const { error } = await admin
      .from('profiles')
      .update({ is_available: available, updated_at: new Date().toISOString() })
      .eq('id', profile.id)

    if (error) throw error

    revalidatePath('/vet/dashboard')
    revalidatePath('/vet/appointments')
    return { success: true, is_available: available }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al actualizar disponibilidad'
    return { success: false, error: msg }
  }
}

export async function getVetAvailabilityAction(vetId?: string | null): Promise<{
  success: boolean
  is_available?: boolean
  error?: string
}> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autorizado' }

    const admin = createAdminClient()

    let query = admin.from('profiles').select('is_available')
    if (vetId) {
      query = query.eq('id', vetId)
    } else {
      query = query.eq('user_id', user.id)
    }

    const { data, error } = await query.maybeSingle()
    if (error) throw error
    if (!data) return { success: false, error: 'Perfil no encontrado' }

    return { success: true, is_available: Boolean(data.is_available) }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al consultar disponibilidad'
    return { success: false, error: msg }
  }
}
