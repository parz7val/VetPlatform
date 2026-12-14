import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isWithinCompletedGrace } from '@/lib/stt/transcript-buffer'

type AdminClient = ReturnType<typeof createAdminClient>

interface TranscriptEntryPayload {
  id: string
  appointment_id: string
  // Untrusted client input — validated below, not assumed to be 'vet' | 'owner'.
  speaker: unknown
  text: string
  spoken_at: string
}

type AuthorizeResult =
  | { ok: true; admin: AdminClient; profileId: string; status: string; updatedAt: string | null }
  | { ok: false; status: number; error: string }

// Shared by GET and POST: both the vet and the owner of the appointment may
// read/write the transcript (dual-participant design — see POST's own
// upsert comment for why both sides legitimately flush both speakers).
// Returns the appointment's status/updated_at too — GET ignores them (a
// finished consult's history is legitimately readable on reopen), POST uses
// them for its own terminal-status gate below.
async function authorizeParticipant(appointmentId: string): Promise<AuthorizeResult> {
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
    .select('id, owner_id, vet_id, status, updated_at')
    .eq('id', appointmentId)
    .single()
  if (!appt) {
    return { ok: false, status: 404, error: 'Cita no encontrada' }
  }
  if (appt.owner_id !== profile.id && appt.vet_id !== profile.id) {
    return { ok: false, status: 403, error: 'Sin permisos para esta cita' }
  }

  return { ok: true, admin, profileId: profile.id, status: appt.status, updatedAt: appt.updated_at }
}

// Seed-on-reopen: returns the persisted transcript history for the
// appointment, mapped back to the client TranscriptEntry shape so the hook
// can rehydrate the panel when a consult is reopened. Degrades gracefully
// (same as POST) if the table doesn't exist yet — the client keeps working
// with live-only entries instead of erroring.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: appointmentId } = await params
    if (!appointmentId) {
      return NextResponse.json({ entries: [] })
    }

    const auth = await authorizeParticipant(appointmentId)
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    // F9: `spoken_at` is text (HH:MM:SS, with fractional-second precision
    // now for diarized multi-speaker splits — see deepgram-engine.ts's
    // nowTimestampMs()), which sorts correctly but can still tie at
    // second/whole-format precision (e.g. non-diarized entries). `created_at`
    // (a real timestamptz, monotonic per insert) is a deterministic
    // secondary tiebreaker.
    const { data, error } = await auth.admin
      .from('consultation_transcript_entries')
      .select('id, speaker, text, spoken_at')
      .eq('appointment_id', appointmentId)
      .order('spoken_at', { ascending: true })
      .order('created_at', { ascending: true })

    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205') {
        console.warn('[consultations/transcript] consultation_transcript_entries missing on GET — apply supabase/migrations/0002_consultation_transcript_entries.sql. Returning empty history.')
        return NextResponse.json({ entries: [], degraded: true })
      }
      console.error('[consultations/transcript] select failed:', error)
      return NextResponse.json({ error: 'No se pudo recuperar la transcripción' }, { status: 500 })
    }

    const entries = (data ?? []).map((row) => ({
      id: row.id,
      timestamp: row.spoken_at,
      speaker: row.speaker,
      text: row.text,
    }))

    return NextResponse.json({ entries })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error interno'
    console.error('[api/consultations/[id]/transcript GET] Error:', err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

// Durable flush target for the transcript batcher (src/lib/stt/transcript-buffer.ts).
// Idempotent by design: upsert on conflict(id) do nothing — retries, double
// flushes, and overlapping vet-tab/owner-tab flushes all collapse safely
// because the entry id is client-generated once per utterance.
//
// Degrades gracefully if consultation_transcript_entries doesn't exist yet
// (migration not applied) — logs and returns 200 so the client keeps the
// entries in memory instead of erroring the consult.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: appointmentId } = await params
    const body = await req.json().catch(() => ({}))
    const entries: TranscriptEntryPayload[] = Array.isArray(body?.entries) ? body.entries : []

    if (!appointmentId || entries.length === 0) {
      return NextResponse.json({ ok: true, persisted: 0 })
    }

    const auth = await authorizeParticipant(appointmentId)
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    // Terminal-status gate — POST only (GET stays open: seed-on-reopen
    // legitimately reads a finished consult's history). 'cancelled'/
    // 'expired' are hard-rejected: there is no legitimate reason to persist
    // transcript for either. 'completed' gets a grace window instead of a
    // hard reject: the tail beacon flush fired by useSpeechRecognition's
    // cleanup (pagehide/unmount) can legitimately land just AFTER the vet's
    // action elsewhere in the app marks the appointment completed — a hard
    // gate here would lose the last few utterances of an otherwise normal
    // consult. See src/lib/stt/transcript-buffer.ts's
    // isWithinCompletedGrace()/TRANSCRIPT_FLUSH_COMPLETED_GRACE_MS. Contrast
    // src/app/api/ai/transcription-token/route.ts, which rejects 'completed'
    // unconditionally with no grace — minting a NEW capture session is never
    // legitimate, whereas persisting an already-captured tail is.
    if (auth.status === 'cancelled' || auth.status === 'expired') {
      return NextResponse.json({ error: 'La cita ya finalizó; no se puede guardar la transcripción.' }, { status: 403 })
    }
    if (auth.status === 'completed' && !isWithinCompletedGrace(auth.updatedAt, Date.now())) {
      return NextResponse.json({ error: 'La cita ya finalizó; no se puede guardar la transcripción.' }, { status: 403 })
    }

    // Map fields EXPLICITLY — never spread the raw client payload. An
    // unknown key reaching PostgREST (PGRST204) would 500 the WHOLE batch;
    // an invalid speaker would corrupt the row. Both participants legitimately
    // flush both speakers' entries (dual-flush idempotent design), so speaker
    // is validated against the allowed set, not tied to the caller's role.
    // M-3: Validar esquema UUID estricto y limitar tamaño de texto para integridad clínica
    const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

    const rows = entries
      .filter((e) => e.id && typeof e.id === 'string' && UUID_REGEX.test(e.id) && typeof e.text === 'string' && e.text.trim().length > 0 && (e.speaker === 'vet' || e.speaker === 'owner'))
      .map((e) => ({
        id: e.id,
        appointment_id: appointmentId,
        speaker: e.speaker,
        text: e.text.slice(0, 3000).trim(),
        spoken_at: e.spoken_at,
      }))

    if (rows.length === 0) {
      return NextResponse.json({ ok: true, persisted: 0 })
    }

    const { error } = await auth.admin
      .from('consultation_transcript_entries')
      .upsert(rows, { onConflict: 'id', ignoreDuplicates: true })

    if (error) {
      // Migration not applied yet — not a client error. PostgREST reports a
      // table absent from its schema cache as PGRST205, not the underlying
      // Postgres 42P01 (undefined_table) — that is the code production
      // actually sees. 42P01 is kept as belt-and-braces.
      if (error.code === '42P01' || error.code === 'PGRST205') {
        console.warn('[consultations/transcript] consultation_transcript_entries missing — apply supabase/migrations/0002_consultation_transcript_entries.sql. Kept in-memory only.')
        return NextResponse.json({ ok: true, persisted: 0, degraded: true })
      }
      console.error('[consultations/transcript] upsert failed:', error)
      return NextResponse.json({ error: 'No se pudo guardar la transcripción' }, { status: 500 })
    }

    return NextResponse.json({ ok: true, persisted: rows.length })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error interno'
    console.error('[api/consultations/[id]/transcript] Error:', err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
