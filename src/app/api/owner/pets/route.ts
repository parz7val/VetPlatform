import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getOwnerPets, createOwnerPet } from '@/services/owner/pets'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles')
    .select('id').eq('user_id', user.id).single()
  if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

  const pets = await getOwnerPets(admin, profile.id)
  return NextResponse.json({ pets: pets.map(({ id, name, species }) => ({ id, name, species })) })
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { name, species } = await req.json().catch(() => ({}))
  if (!name?.trim()) return NextResponse.json({ error: 'El nombre es requerido' }, { status: 400 })
  const validSpecies = ['dog', 'cat', 'bird', 'rabbit', 'other']
  if (!validSpecies.includes(species)) return NextResponse.json({ error: 'Especie inválida' }, { status: 400 })

  const admin = createAdminClient()

  const { data: profile } = await admin.from('profiles')
    .select('id, role, primary_vet_id').eq('user_id', user.id).single()
  if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 404 })
  if (profile.role !== 'pet_owner') return NextResponse.json({ error: 'Solo para tutores' }, { status: 403 })

  // Validar cuota según el plan de salud contratado
  const { checkCanAddPet } = await import('@/services/plans/plan-permissions.service')
  const quota = await checkCanAddPet(profile.id)
  if (!quota.allowed) {
    return NextResponse.json(
      {
        error: `Has alcanzado el límite de mascotas permitidas por tu plan (${quota.maxAllowed}). Actualiza tu cobertura en Planes de Salud para registrar más mascotas.`,
        upgradeRequired: true,
        currentCount: quota.currentCount,
        maxAllowed: quota.maxAllowed,
      },
      { status: 403 }
    )
  }

  const result = await createOwnerPet(admin, profile.id, {
    name: name.trim(),
    species,
    assigned_vet_id: profile.primary_vet_id,
  })

  if (!result) {
    return NextResponse.json({ error: 'No se pudo crear la mascota' }, { status: 500 })
  }

  return NextResponse.json({ success: true, pet_id: result.pet_id })
}
