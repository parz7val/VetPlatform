import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isVetLinkedToOwner } from '@/lib/informes/vet-owner-link'
import { canAffiliateOwner } from '@/lib/informes/record-authorization'
import { z } from 'zod'

const Schema = z.object({
  affiliate: z.boolean(), // true = asignar, false = desafiliar
})

/**
 * POST /api/vet/patients/[ownerId]/affiliate
 * Asigna (o desasigna) TODAS las mascotas activas de un dueño a este veterinario.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ ownerId: string }> },
): Promise<NextResponse> {
  const { ownerId } = await params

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

  // ── Authorization: this is a management action (bulk-affiliate/unaffiliate
  // an owner's active pets), never relationship bootstrap — bootstrap always
  // goes through owner-consented invite acceptance or cold pet creation, none
  // of which call this route. The only live caller (the /vet/patients star
  // toggle) is already scoped to owners this vet is linked to (active
  // appointment or assigned pet — see PatientsPage's activeOwnerIds), so this
  // gate is transparent to that flow. superadmin bypasses.
  const isSuperadmin = profile.role === 'superadmin'
  if (!isSuperadmin) {
    const link = await isVetLinkedToOwner(admin, profile.id, ownerId)
    if (link.error) {
      return NextResponse.json({ error: 'Error al verificar permisos' }, { status: 500 })
    }
    if (!canAffiliateOwner({ isSuperadmin, isVetLinkedToOwner: link.linked })) {
      return NextResponse.json({ error: 'No tienes relación con este tutor' }, { status: 403 })
    }
  }

  const { affiliate } = parsed.data
  const newVetId = affiliate ? profile.id : null

  const { error } = await admin
    .from('pets')
    .update({ assigned_vet_id: newVetId })
    .eq('owner_id', ownerId)
    .eq('is_active', true)

  if (error) {
    console.error('[affiliate POST]', error.message)
    return NextResponse.json({ error: 'Error al guardar' }, { status: 500 })
  }

  return NextResponse.json({ ok: true, affiliate })
}
