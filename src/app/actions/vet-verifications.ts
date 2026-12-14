'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'

/**
 * Genera una URL firmada para documentos o avatares privados de veterinarios.
 * Valida autenticación y rol de superadmin.
 */
export async function getSignedStorageUrlAction(storagePath: string): Promise<string | null> {
  if (!storagePath) return null
  if (storagePath.startsWith('http')) return storagePath

  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return null

    const admin = createAdminClient()
    const { data: profile } = await admin
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (profile?.role !== 'superadmin') return null

    const parts = storagePath.split('/')
    const bucket = parts.shift()!
    const path = parts.join('/')

    const { data } = await admin.storage.from(bucket).createSignedUrl(path, 3600)
    return data?.signedUrl ?? null
  } catch (err) {
    console.error('[getSignedStorageUrlAction] Error:', err)
    return null
  }
}

/**
 * Actualiza el estado de revisión de un veterinario (aprobado, rechazado, pendiente, borrador).
 * Valida rol superadmin y activa onboarding_completed al aprobar.
 */
export async function updateVetReviewStatusAction(
  userId: string,
  review_status: 'draft' | 'pending_review' | 'approved' | 'rejected'
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autorizado' }

    const admin = createAdminClient()
    const { data: profile } = await admin
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (profile?.role !== 'superadmin') return { success: false, error: 'Permiso denegado' }

    const patch: Record<string, unknown> = {
      review_status,
      updated_at: new Date().toISOString(),
    }
    if (review_status === 'approved') {
      patch.onboarding_completed = true
    }

    const { error } = await admin.from('profiles').update(patch).eq('user_id', userId)
    if (error) return { success: false, error: error.message }

    revalidatePath('/admin/support')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al actualizar el estado'
    return { success: false, error: msg }
  }
}
