import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createOwnerObservation } from '@/services/owner/observations'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const body = await req.json().catch(() => ({})) as { pet_id?: string; content?: string }
  const petId = body.pet_id?.trim()
  const content = body.content?.trim()
  if (!petId) return NextResponse.json({ error: 'pet_id requerido' }, { status: 400 })
  if (!content) return NextResponse.json({ error: 'Escribe la observación antes de guardar' }, { status: 400 })

  const admin = createAdminClient()

  const { data: profile } = await admin.from('profiles')
    .select('id, role').eq('user_id', user.id).single()
  if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

  const observation = await createOwnerObservation(admin, profile.id, petId, content)
  if (!observation) {
    return NextResponse.json({ error: 'No se pudo guardar la observación o sin acceso' }, { status: 400 })
  }

  return NextResponse.json({ observation })
}
