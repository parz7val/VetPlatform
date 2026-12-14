import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isVetLinkedToOwner } from '@/lib/informes/vet-owner-link'
import { decideAssign, type DecideAssignReason } from '@/lib/informes/assign-authorization'
import { z } from 'zod'

const Schema = z.object({
  assigned_vet_id: z.string().uuid().nullable(),
})

const DENIAL_MESSAGES: Record<DecideAssignReason, string> = {
  'cross-vet': 'No puedes asignar pacientes a otro veterinario',
  'unlinked-owner': 'No tienes relación con este tutor',
  'foreign-clear': 'No puedes desasignar un paciente de otro veterinario',
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ petId: string }> },
): Promise<NextResponse> {
  const { petId } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('profiles').select('id, role').eq('user_id', user.id).maybeSingle()
  if (!profile || !['veterinarian', 'superadmin'].includes(profile.role))
    return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })

  const parsed = Schema.safeParse(await req.json().catch(() => ({})))
  if (!parsed.success)
    return NextResponse.json({ error: 'Datos inválidos' }, { status: 422 })

  const { assigned_vet_id } = parsed.data
  const isSuperadmin = profile.role === 'superadmin'

  // ── Authorization: this route can name ANY vet, or clear the assignment
  // — with only a role check, a vet could self-assign a stranger's pet and
  // pass the downstream isAssignedVet checks in informes/appointments (the
  // IDOR this closes). superadmin bypasses (cross-vet reassignment, currently
  // dead UI in VetAssignSelect/VetTeamCard, is a superadmin-only capability).
  if (!isSuperadmin) {
    const { data: pet, error: petLookupError } = await admin
      .from('pets').select('owner_id, assigned_vet_id').eq('id', petId).maybeSingle()

    if (petLookupError) {
      return NextResponse.json({ error: 'Error al verificar permisos' }, { status: 500 })
    }
    if (!pet) {
      return NextResponse.json({ error: 'Mascota no encontrada' }, { status: 404 })
    }

    let isLinkedToOwner = false
    if (assigned_vet_id !== null && assigned_vet_id === profile.id) {
      const link = await isVetLinkedToOwner(admin, profile.id, pet.owner_id)
      if (link.error) {
        return NextResponse.json({ error: 'Error al verificar permisos' }, { status: 500 })
      }
      isLinkedToOwner = link.linked
    }

    const decision = decideAssign({
      isSuperadmin,
      targetVetId: assigned_vet_id,
      callerId: profile.id,
      currentAssignedVetId: pet.assigned_vet_id,
      isLinkedToOwner,
    })

    if (!decision.allowed) {
      return NextResponse.json({ error: DENIAL_MESSAGES[decision.reason] }, { status: 403 })
    }
  }

  const { error } = await admin
    .from('pets').update({ assigned_vet_id }).eq('id', petId)
  if (error) {
    console.error('[assign PATCH]', error.message)
    return NextResponse.json({ error: 'Error al guardar' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
