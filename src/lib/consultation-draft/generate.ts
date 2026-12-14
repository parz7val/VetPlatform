// Shared preflight + generation + persistence pipeline for the AI clinical
// draft, extracted so both the plain POST route
// (src/app/api/consultations/[id]/draft/route.ts) and the streaming route
// (src/app/api/consultations/[id]/draft/stream/route.ts) call the exact
// same logic. Only the AI call itself differs between the two (non-
// streaming vs streaming) — everything else (transcript loading, agent
// config, prompt building, parseDraft validation, repair retry,
// persistence) is identical and lives here once.
//
// The 'consumed' sticky pre-check stays OUT of this file, in each route's
// own auth/guard layer, since it needs the request-specific auth flow —
// see design.md section D.

import { createAdminClient } from '@/lib/supabase/admin'
import { callAIProvider, type AIMessage, type AIProviderOptions, type AIResponse } from '@/lib/ai-provider'
import { buildDraftPrompt, buildRepairPrompt, DRAFT_TEMPERATURE, DRAFT_MAX_TOKENS } from './prompt'
import { parseDraft } from './schema'
import type { ConsultationDraft } from './contract'

// PGRST205 (schema-cache table absent) is what PostgREST reports in
// production; 42P01 (undefined_table) is the raw Postgres code, kept as
// belt-and-braces — same pattern as src/app/api/consultations/[id]/transcript/route.ts.
export function isMissingTable(code: string | undefined): boolean {
  return code === 'PGRST205' || code === '42P01'
}

export const MIGRATION_PENDING_WARNING =
  'La persistencia del borrador aún no está disponible en el servidor (falta aplicar una migración pendiente). El borrador seguirá funcionando en esta sesión, pero podría perderse si cierras la pestaña.'

export interface TranscriptEntryFallback {
  id?: unknown
  speaker?: unknown
  text?: unknown
  timestamp?: unknown
  interim?: boolean
}

function speakerLabel(speaker: unknown): string {
  return speaker === 'vet' ? 'Veterinaria' : 'Tutor'
}

export async function loadTranscriptText(
  admin: ReturnType<typeof createAdminClient>,
  appointmentId: string,
  fallbackEntries: TranscriptEntryFallback[],
): Promise<{ text: string; source: 'db' | 'fallback' | 'merged' | 'empty' }> {
  // F9: order by `created_at` too (a secondary, deterministic tiebreaker —
  // see transcript/route.ts's GET for the same reasoning) even though the
  // merge below re-sorts client-side by `spoken_at`/timestamp text, so a
  // same-`spoken_at` tie among DB rows is still resolved by insertion order.
  const { data, error } = await admin
    .from('consultation_transcript_entries')
    .select('id, speaker, text, spoken_at, created_at')
    .eq('appointment_id', appointmentId)
    .order('spoken_at', { ascending: true })
    .order('created_at', { ascending: true })

  const dbRows = !error && Array.isArray(data) ? data : []

  // Client-buffered finals that haven't made it through the durable flush
  // yet (debounce/batch window) are otherwise silently excluded from
  // generation — merge them in by id so a "Generar borrador" click right
  // after speaking never misses the last few utterances.
  const finals = fallbackEntries.filter((e) => !e.interim && typeof e.text === 'string' && e.text.trim().length > 0)

  if (dbRows.length === 0 && finals.length === 0) {
    return { text: '', source: 'empty' }
  }

  type MergedEntry = { speaker: unknown; text: string; timestamp: string; createdAt: string }
  const byId = new Map<string, MergedEntry>()
  for (const e of finals) {
    const id = typeof e.id === 'string' && e.id.length > 0 ? e.id : undefined
    if (!id) continue
    // Not yet durably persisted — no created_at to sort by; '' sorts first
    // among ties, which is fine (finals-not-yet-flushed are the newest
    // utterances anyway, and a same-`spoken_at` tie against a DB row is
    // resolved by the DB row's real created_at below).
    byId.set(id, { speaker: e.speaker, text: e.text as string, timestamp: typeof e.timestamp === 'string' ? e.timestamp : '', createdAt: '' })
  }
  // DB wins on id conflict — it is the durable, already-persisted source of
  // truth, so it overwrites any same-id client-buffered entry.
  for (const row of dbRows) {
    byId.set(row.id, { speaker: row.speaker, text: row.text, timestamp: row.spoken_at, createdAt: row.created_at ?? '' })
  }

  // F9: `timestamp` (spoken_at) is the primary sort key; `createdAt` is a
  // deterministic secondary tiebreaker for entries that happen to share the
  // exact same spoken_at text.
  const merged = Array.from(byId.values()).sort((a, b) =>
    a.timestamp.localeCompare(b.timestamp) || a.createdAt.localeCompare(b.createdAt)
  )
  if (merged.length === 0) {
    return { text: '', source: 'empty' }
  }

  return {
    text: merged.map((e) => `${speakerLabel(e.speaker)}: ${e.text}`).join('\n'),
    source: dbRows.length > 0 && finals.length > 0 ? 'merged' : dbRows.length > 0 ? 'db' : 'fallback',
  }
}

// Same shape as callAIProvider — the plain route passes callAIProvider
// itself, the streaming route passes a thin wrapper around
// streamAIProvider(..., onDelta, signal) that closes over onDelta/signal so
// the exposed signature stays identical.
export type GenerateFn = (
  apiKey: string,
  model: string,
  messages: AIMessage[],
  temperature: number,
  maxTokens: number,
  options?: AIProviderOptions,
) => Promise<AIResponse>

export interface GenerateAndPersistDraftParams {
  admin: ReturnType<typeof createAdminClient>
  appointmentId: string
  profileId: string
  fallbackEntries: TranscriptEntryFallback[]
  /** Non-streaming (callAIProvider) or streaming (streamAIProvider) — see GenerateFn. */
  generate: GenerateFn
}

export type GenerateAndPersistDraftResult =
  | { ok: true; draft: ConsultationDraft; warnings: string[]; persisted: boolean; degraded?: boolean; warningMsg?: string; superseded?: boolean }
  | { ok: false; error: string; status: number; code?: string }

export async function generateAndPersistDraft(params: GenerateAndPersistDraftParams): Promise<GenerateAndPersistDraftResult> {
  const { admin, appointmentId, profileId, fallbackEntries, generate } = params

  const { text: transcriptText } = await loadTranscriptText(admin, appointmentId, fallbackEntries)

  const { data: agent } = await admin.from('ai_agent').select('*').eq('id', 'default').single()
  if (!agent?.openai_api_key) {
    return { ok: false, error: 'El agente IA no está configurado. Contacta al administrador.', status: 502 }
  }
  if (!agent.is_active) {
    return { ok: false, error: 'El agente IA está inactivo.', status: 502 }
  }

  const { system, user } = buildDraftPrompt(transcriptText)
  const messages: AIMessage[] = [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ]

  let reply: string
  try {
    const res = await generate(agent.openai_api_key, agent.model ?? 'gpt-4o', messages, DRAFT_TEMPERATURE, DRAFT_MAX_TOKENS, { jsonMode: true })
    reply = res.reply
  } catch (e) {
    console.error('[consultation-draft/generate] AI provider error:', e)
    return { ok: false, error: `Error de IA: ${e instanceof Error ? e.message : 'Revisa la API key'}`, status: 502, code: 'DRAFT_AI_PROVIDER_ERROR' }
  }

  let parsed = parseDraft(reply)

  // ONE repair retry: feed the validator's own errors back to the model.
  // Always non-streaming, even when the main attempt streamed — this is a
  // single quick corrective call, not part of the user-visible streaming.
  if (!parsed.ok) {
    const repair = buildRepairPrompt(reply, parsed.errors)
    try {
      const res = await callAIProvider(
        agent.openai_api_key,
        agent.model ?? 'gpt-4o',
        [{ role: 'system', content: repair.system }, { role: 'user', content: repair.user }],
        0,
        DRAFT_MAX_TOKENS,
        { jsonMode: true },
      )
      parsed = parseDraft(res.reply)
    } catch (e) {
      console.error('[consultation-draft/generate] AI provider error on repair retry:', e)
    }
  }

  if (!parsed.ok) {
    // Total AI failure = NO REGRESSION. Persist nothing — the vet falls
    // back to filling the informe form manually, exactly as today.
    return { ok: false, error: 'No se pudo generar un borrador válido a partir de la transcripción.', status: 502, code: 'DRAFT_PARSE_FAILED' }
  }

  const draft: ConsultationDraft = parsed.draft
  if (parsed.warnings.length > 0) {
    console.warn(`[consultation-draft/generate] draft warnings for appointment ${appointmentId}:`, parsed.warnings)
  }
  const nowIso = new Date().toISOString()

  // Conditional UPDATE instead of a blind upsert: a background generation
  // (this one) must never overwrite a draft that became 'consumed' — i.e.
  // an informe was confirmed from it — while it was still in flight. That
  // would reopen the exact "duplicate medical record" hole that PATCH's
  // sticky-consumed guard (see judge finding m8, draft/route.ts) was built
  // to close, since this write path bypasses PATCH entirely.
  const { data: updateData, error: updateError } = await admin
    .from('consultation_drafts')
    .update({ status: 'ready', draft, generated_at: nowIso, updated_at: nowIso })
    .eq('appointment_id', appointmentId)
    .neq('status', 'consumed')
    .select('appointment_id')

  if (updateError) {
    if (isMissingTable(updateError.code)) {
      console.warn('[consultation-draft/generate] consultation_drafts missing — apply supabase/migrations/0003_consultation_drafts.sql. Draft returned but not persisted.')
      return { ok: true, draft, warnings: parsed.warnings, persisted: false, degraded: true, warningMsg: MIGRATION_PENDING_WARNING }
    }
    console.error('[consultation-draft/generate] update failed:', updateError)
    return { ok: false, error: 'No se pudo guardar el borrador', status: 500 }
  }

  if (updateData && updateData.length > 0) {
    return { ok: true, draft, warnings: parsed.warnings, persisted: true, superseded: false }
  }

  // No row was updated: either no row exists yet for this appointment (the
  // first-ever draft — safe to insert, nothing to race against), or the
  // existing row is already 'consumed' (this generation was superseded by a
  // confirm that happened while it was in flight — must NOT write over it).
  const { data: existingRow, error: existingError } = await admin
    .from('consultation_drafts')
    .select('status')
    .eq('appointment_id', appointmentId)
    .maybeSingle()

  if (existingError && !isMissingTable(existingError.code)) {
    console.error('[consultation-draft/generate] post-update existence check failed:', existingError)
    return { ok: false, error: 'No se pudo guardar el borrador', status: 500 }
  }

  if (existingRow?.status === 'consumed') {
    return { ok: true, draft, warnings: parsed.warnings, persisted: false, superseded: true }
  }

  const { error: insertError } = await admin
    .from('consultation_drafts')
    .insert({ appointment_id: appointmentId, vet_id: profileId, status: 'ready', draft, generated_at: nowIso, updated_at: nowIso })

  if (insertError) {
    if (isMissingTable(insertError.code)) {
      console.warn('[consultation-draft/generate] consultation_drafts missing — apply supabase/migrations/0003_consultation_drafts.sql. Draft returned but not persisted.')
      return { ok: true, draft, warnings: parsed.warnings, persisted: false, degraded: true, warningMsg: MIGRATION_PENDING_WARNING }
    }
    console.error('[consultation-draft/generate] insert failed:', insertError)
    return { ok: false, error: 'No se pudo guardar el borrador', status: 500 }
  }

  return { ok: true, draft, warnings: parsed.warnings, persisted: true, superseded: false }
}
