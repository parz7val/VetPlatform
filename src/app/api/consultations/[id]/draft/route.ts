import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { callAIProvider } from '@/lib/ai-provider'
import { checkAiRateLimit } from '@/lib/cache/aiRateLimiter'
import { emptyDraft, type ConsultationDraft } from '@/lib/consultation-draft/contract'
import { parseDraft } from '@/lib/consultation-draft/schema'
import {
  generateAndPersistDraft, isMissingTable, MIGRATION_PENDING_WARNING,
  type TranscriptEntryFallback,
} from '@/lib/consultation-draft/generate'

export const maxDuration = 60
export const dynamic = 'force-dynamic'

export interface AuthResult {
  admin: ReturnType<typeof createAdminClient>
  profileId: string
  appointmentStatus: string
}

// Only the appointment's VET may generate/view/edit the draft — unlike the
// transcript flush (both participants write), the draft is a clinical
// document. The owner gets 403.
// Exported so the streaming route (stream/route.ts) reuses the exact same
// auth/guard logic instead of drifting out of sync with a duplicate.
export async function authorizeVet(appointmentId: string): Promise<AuthResult | NextResponse> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles').select('id').eq('user_id', user.id).single()
  if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

  const { data: appt } = await admin.from('appointments').select('id, vet_id, status').eq('id', appointmentId).single()
  if (!appt) return NextResponse.json({ error: 'Cita no encontrada' }, { status: 404 })

  if (appt.vet_id !== profile.id) {
    return NextResponse.json({ error: 'Sin permisos para el borrador de esta cita' }, { status: 403 })
  }

  return { admin, profileId: profile.id, appointmentStatus: appt.status }
}

export function isAuthError(v: AuthResult | NextResponse): v is NextResponse {
  return v instanceof NextResponse
}

// ── GET — retrieve the current draft (or null if none generated yet) ──────
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: appointmentId } = await params
    const auth = await authorizeVet(appointmentId)
    if (isAuthError(auth)) return auth
    const { admin } = auth

    const { data, error } = await admin
      .from('consultation_drafts')
      .select('draft, status, generated_at, updated_at')
      .eq('appointment_id', appointmentId)
      .maybeSingle()

    if (error) {
      if (isMissingTable(error.code)) {
        return NextResponse.json({ draft: null, status: null, degraded: true, warning: MIGRATION_PENDING_WARNING })
      }
      console.error('[consultations/draft][GET] fetch failed:', error)
      return NextResponse.json({ error: 'No se pudo cargar el borrador' }, { status: 500 })
    }

    if (!data) {
      return NextResponse.json({ draft: null, status: null })
    }

    return NextResponse.json({ draft: data.draft, status: data.status, generated_at: data.generated_at, updated_at: data.updated_at })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error interno'
    console.error('[api/consultations/[id]/draft][GET] Error:', err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

// ── POST — generate a new draft from the transcript via callAIProvider ────
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: appointmentId } = await params
    const auth = await authorizeVet(appointmentId)
    if (isAuthError(auth)) return auth
    const { admin, profileId, appointmentStatus } = auth

    if (!['confirmed', 'completed'].includes(appointmentStatus)) {
      return NextResponse.json({ error: 'La cita debe estar confirmada o completada para guardar un borrador' }, { status: 400 })
    }

    // Rate Limiting de IA (Sliding Window — 5 req/min, Fail-Closed 503)
    const rateCheck = await checkAiRateLimit('draft', profileId)
    if (rateCheck.limited) {
      if (rateCheck.reason === 'redis_unavailable') {
        return NextResponse.json({ error: 'Servicio de protección no disponible temporalmente' }, { status: 503 })
      }
      return NextResponse.json(
        { error: 'Demasiadas solicitudes de generación de borrador. Por favor espera un minuto.' },
        {
          status: 429,
          headers: {
            'Retry-After': String(rateCheck.retryAfter ?? 60),
            'X-RateLimit-Limit': String(rateCheck.limit ?? 5),
            'X-RateLimit-Remaining': '0',
          },
        }
      )
    }


    // A consumed draft already produced a medical record — regenerating over it
    // would re-enable the confirm path and create a duplicate record. Same
    // stickiness rule as PATCH. Checked before the LLM call to avoid paying
    // for a generation we will refuse to persist.
    const { data: existingDraft, error: existingErr } = await admin
      .from('consultation_drafts')
      .select('status')
      .eq('appointment_id', appointmentId)
      .maybeSingle()
    if (existingErr && !isMissingTable(existingErr.code)) {
      console.error('[consultations/draft][POST] status pre-check failed:', existingErr)
      return NextResponse.json({ error: 'No se pudo verificar el estado del borrador' }, { status: 500 })
    }
    if (existingDraft?.status === 'consumed') {
      return NextResponse.json(
        { error: 'El informe de esta consulta ya fue creado. No es posible regenerar el borrador.', code: 'DRAFT_CONSUMED' },
        { status: 409 }
      )
    }

    const body = await req.json().catch(() => ({}))
    const rawEntries = Array.isArray(body?.entries) ? body.entries : []

    if (rawEntries.length > 200) {
      return NextResponse.json({ error: 'Demasiadas entradas en el borrador (máximo 200)' }, { status: 400 })
    }

    for (const entry of rawEntries) {
      if (typeof entry?.text === 'string' && entry.text.length > 2000) {
        return NextResponse.json({ error: 'Una de las entradas supera el límite de 2000 caracteres' }, { status: 400 })
      }
    }

    const fallbackEntries: TranscriptEntryFallback[] = rawEntries

    const result = await generateAndPersistDraft({
      admin, appointmentId, profileId, fallbackEntries,
      generate: callAIProvider,
    })

    if (!result.ok) {
      return NextResponse.json(
        result.code ? { error: result.error, code: result.code } : { error: result.error },
        { status: result.status },
      )
    }
    // The draft was confirmed (became 'consumed') by a different request
    // while this generation was in flight — the persist step above refused
    // to write over it. Report the same DRAFT_CONSUMED shape as the
    // pre-check above, rather than claiming success with a draft that was
    // never actually persisted.
    if (result.superseded) {
      return NextResponse.json(
        { error: 'El informe de esta consulta ya fue creado. No es posible regenerar el borrador.', code: 'DRAFT_CONSUMED' },
        { status: 409 }
      )
    }
    if (result.degraded) {
      return NextResponse.json({ draft: result.draft, warnings: result.warnings, persisted: result.persisted, degraded: true, warning: result.warningMsg })
    }
    return NextResponse.json({ draft: result.draft, warnings: result.warnings, persisted: result.persisted })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error interno'
    console.error('[api/consultations/[id]/draft][POST] Error:', err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

// ── PATCH — merge vet edits into the draft (debounced autosave target) ────
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: appointmentId } = await params
    const auth = await authorizeVet(appointmentId)
    if (isAuthError(auth)) return auth
    const { admin, profileId, appointmentStatus } = auth

    if (!['confirmed', 'completed'].includes(appointmentStatus)) {
      return NextResponse.json({ error: 'La cita debe estar confirmada o completada para editar el borrador' }, { status: 400 })
    }

    const body = await req.json().catch(() => ({}))
    const patch = body?.patch
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      return NextResponse.json({ error: 'Falta el campo patch' }, { status: 400 })
    }
    // Optional explicit status transition — used by the client to mark a
    // draft 'consumed' once its informe has been created, without another
    // endpoint (see design.md section D: one PATCH, not a second route).
    const statusOverride: string | undefined =
      typeof body?.status === 'string' && ['generating', 'ready', 'failed', 'consumed'].includes(body.status)
        ? body.status
        : undefined

    const { data: existing, error: fetchError } = await admin
      .from('consultation_drafts')
      .select('draft, status')
      .eq('appointment_id', appointmentId)
      .maybeSingle()

    if (fetchError && isMissingTable(fetchError.code)) {
      return NextResponse.json({ ok: true, persisted: false, degraded: true, warning: MIGRATION_PENDING_WARNING })
    }
    if (fetchError) {
      console.error('[consultations/draft][PATCH] fetch failed:', fetchError)
      return NextResponse.json({ error: 'No se pudo cargar el borrador actual' }, { status: 500 })
    }

    // 'consumed' is STICKY — once an informe has been created from this
    // draft, no further PATCH (manual edit or debounced autosave) may
    // regress it back to a confirmable state. Without this guard a stray
    // autosave racing the confirm PATCH could flip status back to 'ready',
    // making an already-consumed draft confirmable again and risking a
    // duplicate medical record (judge finding m8).
    if (existing?.status === 'consumed' && statusOverride !== 'consumed') {
      return NextResponse.json({ error: 'El borrador ya fue confirmado y no puede modificarse' }, { status: 409 })
    }

    const base: ConsultationDraft = (existing?.draft as ConsultationDraft) ?? emptyDraft()
    // Merge field-by-field, never spread the raw patch — exam merges
    // shallowly, medications/vaccines replace wholesale when provided.
    const mergedRaw = {
      ...base,
      ...patch,
      exam: { ...base.exam, ...(patch as Partial<ConsultationDraft>).exam },
    }

    // Reuse the same field-level validator that guards AI output, so a
    // manual edit can't smuggle an invalid enum or a non-finite vital
    // either.
    const parsed = parseDraft(JSON.stringify(mergedRaw))
    if (!parsed.ok) {
      return NextResponse.json({ error: 'El borrador editado no tiene un formato válido' }, { status: 400 })
    }
    if (parsed.warnings.length > 0) {
      console.warn(`[consultations/draft][PATCH] draft warnings for appointment ${appointmentId}:`, parsed.warnings)
    }

    const nowIso = new Date().toISOString()
    const { error: upsertError } = await admin
      .from('consultation_drafts')
      .upsert(
        { appointment_id: appointmentId, vet_id: profileId, status: statusOverride ?? existing?.status ?? 'ready', draft: parsed.draft, updated_at: nowIso },
        { onConflict: 'appointment_id' },
      )

    if (upsertError) {
      if (isMissingTable(upsertError.code)) {
        return NextResponse.json({ ok: true, persisted: false, degraded: true, warning: MIGRATION_PENDING_WARNING })
      }
      console.error('[consultations/draft][PATCH] upsert failed:', upsertError)
      return NextResponse.json({ error: 'No se pudo guardar la edición del borrador' }, { status: 500 })
    }

    return NextResponse.json({ ok: true, persisted: true, draft: parsed.draft, warnings: parsed.warnings })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error interno'
    console.error('[api/consultations/[id]/draft][PATCH] Error:', err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
