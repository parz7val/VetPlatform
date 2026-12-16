import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { extractCoords, obfuscateCoords } from '@/lib/geo'

export const dynamic = 'force-dynamic'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { id } = await params

  const { data: vet, error } = await supabase
    .from('profiles')
    .select('id, full_name, avatar_url, role, city, state, country, location')
    .eq('id', id)
    .in('role', ['veterinarian'])
    .eq('review_status', 'approved')
    .maybeSingle()

  if (error || !vet) {
    return NextResponse.json({ error: 'Veterinario no encontrado' }, { status: 404 })
  }

  const coords = obfuscateCoords(extractCoords(vet.location))

  return NextResponse.json({
    data: {
      id: vet.id,
      full_name: vet.full_name,
      avatar_url: vet.avatar_url,
      role: vet.role,
      city: vet.city,
      state: vet.state,
      country: vet.country,
      location: coords,
    }
  })
}

