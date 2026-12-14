import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { fetchOwnerVetNetwork } from '@/services/owner/vetNetwork'

export const dynamic = 'force-dynamic'

export async function GET(): Promise<NextResponse> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const admin = createAdminClient()
    const { data: profile } = await admin
      .from('profiles')
      .select('id, role, primary_vet_id')
      .eq('user_id', user.id)
      .single()

    if (!profile) {
      return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })
    }

    if (profile.role !== 'pet_owner') {
      return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
    }

    const network = await fetchOwnerVetNetwork(profile.id, profile.primary_vet_id)

    return NextResponse.json({ network })
  } catch (err: any) {
    console.error('[vet-network] unhandled error:', err)
    return NextResponse.json({ error: err.message ?? 'Error interno' }, { status: 500 })
  }
}
