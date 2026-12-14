import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ensureProfile } from '@/lib/ensure-profile'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { pet_name, pet_species } = await req.json().catch(() => ({}))

  const admin = createAdminClient()

  const profile = await ensureProfile(user)
  if (!profile) return NextResponse.json({ error: 'No se pudo crear el perfil' }, { status: 500 })
  if (profile.role !== 'pet_owner') return NextResponse.json({ error: 'Solo para tutores' }, { status: 403 })

  // Crear mascota si se proporcionó nombre y especie
  if (pet_name?.trim() && pet_species) {
    await admin.from('pets').insert({
      owner_id:  profile.id,
      name:      pet_name.trim(),
      species:   pet_species,
    })
  }

  return NextResponse.json({ success: true })
}
