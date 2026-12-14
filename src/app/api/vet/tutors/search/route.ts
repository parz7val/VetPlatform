import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()
    const { data: profile } = await admin
      .from('profiles')
      .select('id, role')
      .eq('user_id', user.id)
      .single()

    if (!profile || !['veterinarian', 'superadmin'].includes(profile.role ?? '')) {
      return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
    }

    const { searchParams } = new URL(req.url)
    const emailParam = searchParams.get('email')
    if (!emailParam || !emailParam.trim()) {
      return NextResponse.json({ error: 'Email requerido' }, { status: 400 })
    }

    const cleanEmail = emailParam.trim().toLowerCase()

    const { data: tutor, error } = await admin
      .from('profiles')
      .select('id, full_name, email, avatar_url')
      .eq('email', cleanEmail)
      .eq('role', 'pet_owner')
      .maybeSingle()

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ success: true, tutor: tutor ?? null })
  } catch (err: any) {
    console.error('Tutor search error:', err)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}
