import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { TERMINAL_APPOINTMENT_STATUSES } from '@/types'

type AdminClient = ReturnType<typeof createAdminClient>

type AuthorizeResult =
  | { ok: true; admin: AdminClient }
  | { ok: false; status: number; error: string }

// Vet-of-the-appointment ONLY — narrower than the dual-participant
// authorizeParticipant() in ../route.ts (GET/POST). Presencial diarization
// has no owner client in the room, so only the vet ever sees the ⇄ control
// and only the vet may trigger a relabel.
async function authorizeVet(appointmentId: string): Promise<AuthorizeResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { ok: false, status: 401, error: 'No autorizado' }
  }

  const admin = createAdminClient()

  const { data: profile } = await admin
    .from('profiles')
    .select('id')
    .eq('user_id', user.id)
    .single()
  if (!profile) {
    return { ok: false, status: 403, error: 'Perfil no encontrado' }
  }

  const { data: appt } = await admin
    .from('appointments')
    .select('id, vet_id, modality, status')
    .eq('id', appointmentId)
    .single()
  if (!appt) {
    return { ok: false, status: 404, error: 'Cita no encontrada' }
  }
  if (appt.vet_id !== profile.id) {
    return { ok: false, status: 403, error: 'Sin permisos para esta cita' }
  }

  // Diarization (and therefore the ⇄ correction) only exists for presencial
  // consultations — a videollamada/null-modality appointment has no
  // diarized speakers to relabel. Mirrors the terminal-status guard on
  // /api/ai/transcription-token (src/app/api/ai/transcription-token/route.ts).
  if (appt.modality !== 'presencial') {
    return { ok: false, status: 409, error: 'El cambio de etiquetas solo está disponible para consultas presenciales.' }
  }

  if (TERMINAL_APPOINTMENT_STATUSES.includes(appt.status)) {
    return { ok: false, status: 403, error: 'La cita ya finalizó; no se puede reetiquetar la transcripción.' }
  }

  return { ok: true, admin }
}

// Atomic global swap of vet<->owner for EVERY persisted transcript row of
// this appointment — see
// supabase/migrations/0004_relabel_transcript_speakers_rpc.sql for why a
// plain re-flush cannot do this (the POST route's idempotent upsert drops a
// re-upsert of an id that already exists, even with a changed `speaker`).
//
// Degrades gracefully if the migration hasn't been applied yet: PostgREST
// reports a missing RPC function as PGRST202 ("Could not find the function
// in the schema cache"); PGRST205 (missing table/relation, same code the
// sibling GET/POST route already handles for the table itself) is also
// tolerated defensively. Either way this returns 200 with `degraded: true`
// — the vet's already-inverted local labels are the source of truth for
// the current session either way; only durability across a reload is lost.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: appointmentId } = await params
    if (!appointmentId) {
      return NextResponse.json({ error: 'Falta el identificador de la cita' }, { status: 400 })
    }

    const auth = await authorizeVet(appointmentId)
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const { error } = await auth.admin.rpc('relabel_transcript_speakers', {
      p_appointment_id: appointmentId,
    })

    if (error) {
      if (error.code === 'PGRST202' || error.code === 'PGRST205') {
        console.warn('[consultations/transcript/relabel] relabel_transcript_speakers RPC missing — apply supabase/migrations/0004_relabel_transcript_speakers_rpc.sql. Keeping local labels only.')
        return NextResponse.json({ ok: true, degraded: true })
      }
      console.error('[consultations/transcript/relabel] rpc failed:', error)
      return NextResponse.json({ error: 'No se pudo reetiquetar la transcripción' }, { status: 500 })
    }

    return NextResponse.json({ ok: true })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error interno'
    console.error('[api/consultations/[id]/transcript/relabel PATCH] Error:', err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
