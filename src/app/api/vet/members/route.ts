import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()
    const { data: profile } = await admin
      .from('profiles').select('id, role').eq('user_id', user.id).single()
    if (!profile || !['veterinarian'].includes(profile.role ?? '')) {
      return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
    }

    // Fetch all pets assigned to this vet
    const { data: pets } = await admin
      .from('pets')
      .select('owner_id, profiles!pets_owner_id_fkey(id, full_name, email)')
      .eq('assigned_vet_id', profile.id)
      .not('owner_id', 'is', null)

    // Deduplicate owners
    const ownersMap = new Map<string, { id: string; full_name: string; email: string }>()
    for (const pet of (pets ?? [])) {
      const p = pet.profiles as unknown as { id: string; full_name: string; email: string } | null
      if (p && !ownersMap.has(p.id)) {
        ownersMap.set(p.id, { id: p.id, full_name: p.full_name, email: p.email })
      }
    }

    return NextResponse.json({ members: Array.from(ownersMap.values()) })
  } catch (err) {
    console.error('Error fetching members:', err)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}
