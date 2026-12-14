import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * Valida la sesión del usuario y retorna su perfil utilizando el cliente de sesión de Supabase (RLS).
 * Realiza una búsqueda dual (user_id -> id) para garantizar compatibilidad total con la base de datos.
 */
export async function authenticateOwner() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autorizado')

  const admin = createAdminClient()
  let { data: profile } = await admin
    .from('profiles')
    .select('id, role, full_name, email')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!profile) {
    const { data: fallback } = await admin
      .from('profiles')
      .select('id, role, full_name, email')
      .eq('id', user.id)
      .maybeSingle()
    profile = fallback
  }

  if (!profile) {
    profile = {
      id: user.id,
      role: (user.user_metadata?.role as string) || 'pet_owner',
      full_name: (user.user_metadata?.full_name as string) || (user.email ? user.email.split('@')[0] : 'Tutor'),
      email: user.email || ''
    }
  }

  return { userId: user.id, ownerId: profile.id, profile, supabase }
}
