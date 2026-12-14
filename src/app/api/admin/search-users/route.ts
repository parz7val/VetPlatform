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
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (profile?.role !== 'superadmin') {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    const { searchParams } = new URL(req.url)
    const rawQ = searchParams.get('q') || ''
    const q = rawQ.replace(/[(),]/g, '').trim()

    if (!q) {
      return NextResponse.json({ users: [] })
    }

    const { data: users, error } = await admin
      .from('profiles')
      .select('user_id, full_name, email, role, is_tester')
      .or(`full_name.ilike.%${q}%,email.ilike.%${q}%`)
      .order('full_name')
      .limit(10)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ users: users ?? [] })
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Error interno'
    return NextResponse.json({ error: errMsg }, { status: 500 })
  }
}
