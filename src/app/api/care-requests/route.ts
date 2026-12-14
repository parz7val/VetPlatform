import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { formatTime } from '@/lib/utils/date'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('profiles')
    .select('id, role')
    .eq('user_id', user.id)
    .single()

  if (!profile || !['veterinarian'].includes(profile.role)) {
    return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
  }

  // Get care requests directed to the logged-in vet
  const { data: requests, error } = await admin
    .from('care_requests')
    .select(`
      id, requester_id, pet_name, pet_species, reason, preferred_vet_id,
      status, rejection_note, created_at, responded_at, retry_after,
      profiles!requester_id(full_name, email, avatar_url)
    `)
    .eq('preferred_vet_id', profile.id)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: 'Error al obtener solicitudes' }, { status: 500 })

  return NextResponse.json({ data: requests ?? [] })
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('profiles')
    .select('id, role')
    .eq('user_id', user.id)
    .single()

  if (!profile || profile.role !== 'pet_owner') {
    return NextResponse.json({ error: 'Solo tutores de mascotas pueden enviar solicitudes' }, { status: 403 })
  }

  let body: { pet_id?: string; reason?: string; preferred_vet_id?: string }
  try {
    body = await req.json().catch(() => ({}))
  } catch {
    return NextResponse.json({ error: 'Formato de petición inválido' }, { status: 400 })
  }

  const { pet_id, reason, preferred_vet_id } = body
  if (!preferred_vet_id) return NextResponse.json({ error: 'preferred_vet_id requerido' }, { status: 400 })
  if (!pet_id) return NextResponse.json({ error: 'Selecciona una mascota antes de enviar la solicitud' }, { status: 400 })

  // Verify vet exists and has correct role
  const { data: vet } = await admin
    .from('profiles')
    .select('id, role')
    .eq('id', preferred_vet_id)
    .single()
  if (!vet || !['veterinarian'].includes(vet.role)) {
    return NextResponse.json({ error: 'Veterinario no encontrado' }, { status: 404 })
  }

  // Verify pet exists and the requester has direct ownership (Anti-BOLA)
  const { data: pet } = await admin.from('pets')
    .select('id, name, species, owner_id')
    .eq('id', pet_id)
    .single()
  if (!pet) return NextResponse.json({ error: 'Mascota no encontrada' }, { status: 404 })
  if (pet.owner_id !== profile.id) {
    return NextResponse.json({ error: 'Sin acceso a esta mascota' }, { status: 403 })
  }

  // Check for existing pending request
  const { data: pending } = await admin
    .from('care_requests')
    .select('id')
    .eq('preferred_vet_id', preferred_vet_id)
    .eq('requester_id', profile.id)
    .eq('status', 'pending')
    .maybeSingle()
  if (pending) return NextResponse.json({ error: 'Ya tienes una solicitud pendiente con este veterinario' }, { status: 409 })

  // Check retry_after on last rejection
  const { data: lastRejection } = await admin
    .from('care_requests')
    .select('retry_after')
    .eq('preferred_vet_id', preferred_vet_id)
    .eq('requester_id', profile.id)
    .in('status', ['rejected', 'blocked'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (lastRejection?.retry_after && new Date(lastRejection.retry_after) > new Date()) {
    const retryAt = formatTime(lastRejection.retry_after, { timeZone: 'UTC' })
    return NextResponse.json(
      { error: `Puedes reintentar a partir de las ${retryAt} UTC` },
      { status: 429 }
    )
  }

  const { data: newRequest, error } = await admin
    .from('care_requests')
    .insert({
      requester_id: profile.id,
      pet_name: pet.name,
      pet_species: pet.species,
      reason: reason?.trim() || null,
      preferred_vet_id: preferred_vet_id,
    })
    .select('id')
    .single()

  if (error) return NextResponse.json({ error: 'Error al crear solicitud' }, { status: 500 })

  return NextResponse.json({ data: newRequest }, { status: 201 })
}
