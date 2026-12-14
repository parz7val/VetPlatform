import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()
    const { data: profile } = await admin
      .from('profiles').select('id, role').eq('user_id', user.id).single()
    if (!profile || !['veterinarian', 'superadmin'].includes(profile.role ?? '')) {
      return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
    }

    const { data: appointment, error } = await admin
      .from('appointments')
      .select('id, vet_id, pet_id, is_virtual, modality, pets(name)')
      .eq('id', id)
      .single()

    if (error || !appointment) {
      return NextResponse.json({ error: 'Cita no encontrada' }, { status: 404 })
    }

    if (profile.role !== 'superadmin' && appointment.vet_id !== profile.id) {
      return NextResponse.json({ error: 'Acceso denegado a esta cita' }, { status: 403 })
    }

    return NextResponse.json({ appointment })
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? 'Internal Server Error' }, { status: 500 })
  }
}
