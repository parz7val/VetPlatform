'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'

export interface UpdateDirectorySettingsInput {
  primaryVetId: string | null
  notificationPreferences: {
    email: boolean
    in_app: boolean
  }
}

export async function updateDirectorySettingsAction(input: UpdateDirectorySettingsInput): Promise<{
  success: boolean
  error?: string
}> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autorizado' }

    const admin = createAdminClient()
    const { error } = await admin
      .from('profiles')
      .update({
        primary_vet_id: input.primaryVetId,
        notification_preferences: input.notificationPreferences,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', user.id)

    if (error) throw error

    revalidatePath('/directorio/settings')
    revalidatePath('/owner/settings')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al guardar la configuración'
    return { success: false, error: msg }
  }
}
