import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getVideoCallUrlFor } from '@/lib/video-call'
import type { ConfirmedAppointment } from '@/types/notifications'

export const dynamic = 'force-dynamic'

// GET /api/owner/appointments/confirmation
// Returns appointments confirmed in the last 48h for the authenticated owner.
// Used by the toast component to detect new confirmations.
export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const admin = createAdminClient()

  const { data: profile } = await admin.from('profiles')
    .select('id, role').eq('user_id', user.id).single()
  if (!profile || profile.role !== 'pet_owner') {
    return NextResponse.json({ appointments: [] })
  }

  const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString()

  const { data: appts } = await admin.from('appointments')
    .select('id, pet_id, appointment_date, appointment_time, is_virtual, modality, vet_id, pets(name)')
    .eq('owner_id', profile.id)
    .eq('status', 'confirmed')
    .gte('updated_at', cutoff)
    .order('updated_at', { ascending: false })
    .limit(10)

  if (!appts || appts.length === 0) {
    return NextResponse.json({ appointments: [] })
  }

  // Batch-fetch vet names
  const vetIds = [...new Set(appts.map(a => a.vet_id).filter(Boolean) as string[])]
  const { data: vetProfiles } = vetIds.length > 0
    ? await admin.from('profiles').select('id, full_name').in('id', vetIds)
    : { data: [] }
  const vetMap = Object.fromEntries((vetProfiles ?? []).map(p => [p.id, p.full_name as string]))

  // Batch-fetch conversations (take the most recent one per vet + pet combo)
  const { data: convRows } = await admin.from('conversations')
    .select('id, vet_id, pet_id, metadata')
    .eq('owner_id', profile.id)
    .gte('created_at', cutoff)
    .order('created_at', { ascending: false })
    .limit(20)

  type ConvRow = { id: string; vet_id: string | null; pet_id: string | null; metadata: Record<string, unknown> | null }
  const convs = (convRows ?? []) as ConvRow[]

  type ApptRow = (typeof appts)[number] & {
    pets:   { name: string } | null
  }

  const result: ConfirmedAppointment[] = (appts as unknown as ApptRow[]).map(a => {
    // Find conversation: prefer metadata match, fall back to vet+pet match
    const conv =
      convs.find(c => c.metadata?.appointment_id === a.id) ??
      (a.vet_id ? convs.find(c => c.vet_id === a.vet_id && c.pet_id === a.pet_id) : null)

    return {
      id:              a.id,
      petName:         a.pets?.name ?? '—',
      vetName:         (a.vet_id ? (vetMap[a.vet_id] ?? 'El veterinario') : 'El veterinario'),
      clinicName:      '—',
      appointmentDate: a.appointment_date ? String(a.appointment_date).split('T')[0] : '',
      appointmentTime: ((a.appointment_time as string) || '').slice(0, 5),
      isVirtual:       Boolean(a.is_virtual),
      videoCallUrl:    getVideoCallUrlFor(a.id),
      conversationId:  conv?.id ?? null,
    }
  })

  return NextResponse.json({ appointments: result })
}
