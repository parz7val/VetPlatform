import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { searchParams } = req.nextUrl
  const vetId = searchParams.get('vetId')
  if (!vetId) return NextResponse.json({ error: 'vetId es requerido' }, { status: 400 })

  const [vetRes, schedulesRes] = await Promise.all([
    supabase.from('profiles')
      .select('id, full_name, avatar_url, role, gender, review_status')
      .eq('id', vetId)
      .single(),
    supabase.from('clinic_schedules')
      .select('id, day_of_week, start_time, end_time, slot_duration, is_active, vet_profile_id, allowed_service_ids, buffer_minutes')
      .eq('vet_profile_id', vetId)
      .eq('is_active', true)
  ])

  if (!vetRes.data) {
    return NextResponse.json({ error: 'Veterinario no encontrado' }, { status: 404 })
  }

  if (vetRes.data.review_status !== 'approved' && vetRes.data.role === 'veterinarian') {
    return NextResponse.json({ error: 'El veterinario no se encuentra habilitado para agendamiento público.' }, { status: 403 })
  }

  const vet = {
    id: vetRes.data.id,
    full_name: vetRes.data.full_name,
    avatar_url: vetRes.data.avatar_url,
    role: vetRes.data.role,
    gender: vetRes.data.gender,
    has_availability: (schedulesRes.data ?? []).length > 0
  }

  return NextResponse.json({
    vet,
    schedules: schedulesRes.data ?? []
  })
}
