import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  checkOwnerCanRateVet,
  getVetRatingSummary,
  submitVetRating,
} from '@/services/ratings.service'

export const dynamic = 'force-dynamic'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: vetId } = await params
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const admin = createAdminClient()
    const { data: profile } = await admin
      .from('profiles')
      .select('id, role')
      .eq('user_id', user.id)
      .single()

    if (!profile) {
      return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 404 })
    }

    const [summary, eligibility] = await Promise.all([
      getVetRatingSummary(vetId),
      profile.role === 'pet_owner'
        ? checkOwnerCanRateVet(profile.id, vetId)
        : Promise.resolve({ canRate: false, appointmentId: null, existingRating: null, reason: 'Solo tutores pueden valorar.' }),
    ])

    return NextResponse.json({
      summary,
      eligibility,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error desconocido'
    console.error('[GET /api/directorio/vets/[id]/rate] Error:', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: vetId } = await params
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const admin = createAdminClient()
    const { data: profile } = await admin
      .from('profiles')
      .select('id, role')
      .eq('user_id', user.id)
      .single()

    if (!profile) {
      return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 404 })
    }

    if (profile.role !== 'pet_owner') {
      return NextResponse.json({ error: 'Solo tutores de mascotas pueden calificar veterinarios' }, { status: 403 })
    }

    const body = await req.json()
    const { rating, comment, is_anonymous } = body

    if (typeof rating !== 'number' || rating < 1 || rating > 5) {
      return NextResponse.json({ error: 'La calificación debe ser de 1 a 5 estrellas' }, { status: 400 })
    }

    const result = await submitVetRating({
      ownerProfileId: profile.id,
      vetId,
      rating,
      comment: typeof comment === 'string' ? comment : undefined,
      isAnonymous: Boolean(is_anonymous),
    })

    return NextResponse.json(result)
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al registrar valoración'
    console.error('[POST /api/directorio/vets/[id]/rate] Error:', message)
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
