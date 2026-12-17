import { NextRequest } from 'next/server'
import { callAIProvider, streamAIProvider, supportsStreaming } from '@/lib/ai-provider'
import { generateAndPersistDraft, isMissingTable, type TranscriptEntryFallback } from '@/lib/consultation-draft/generate'
import { authorizeVet, isAuthError } from '../route'
import { checkAiRateLimit } from '@/lib/cache/aiRateLimiter'

export const maxDuration = 60
export const dynamic = 'force-dynamic'

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

// ── POST — same auth/guard/generation pipeline as ../route.ts's POST, but
// streams the main LLM generation attempt to the client as SSE frames
// instead of waiting for the full reply. Preview-only: what gets persisted
// is still exactly what generateAndPersistDraft() validates via
// parseDraft() — this route adds no new write path.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: appointmentId } = await params
  const auth = await authorizeVet(appointmentId)
  if (isAuthError(auth)) return auth
  const { admin, profileId, appointmentStatus } = auth

  if (!['confirmed', 'completed'].includes(appointmentStatus)) {
    return jsonResponse({ error: 'La cita debe estar confirmada o completada para generar un borrador' }, 400)
  }

  const rateCheck = await checkAiRateLimit('draft', profileId)
  if (rateCheck.limited) {
    if (rateCheck.reason === 'redis_unavailable') {
      return jsonResponse({ error: 'Servicio de IA no disponible temporalmente' }, 503)
    }
    return jsonResponse(
      { error: `Límite de solicitudes excedido. Intenta de nuevo en ${rateCheck.retryAfter ?? 60}s.` },
      429,
    )
  }

  // Same 'consumed' sticky pre-check as the non-streaming POST — a consumed
  // draft already produced a medical record; regenerating over it (streamed
  // or not) would re-enable the confirm path and risk a duplicate record.
  const { data: existingDraft, error: existingErr } = await admin
    .from('consultation_drafts')
    .select('status')
    .eq('appointment_id', appointmentId)
    .maybeSingle()
  if (existingErr && !isMissingTable(existingErr.code)) {
    console.error('[consultations/draft/stream][POST] status pre-check failed:', existingErr)
    return jsonResponse({ error: 'No se pudo verificar el estado del borrador' }, 500)
  }
  if (existingDraft?.status === 'consumed') {
    return jsonResponse(
      { error: 'El informe de esta consulta ya fue creado. No es posible regenerar el borrador.', code: 'DRAFT_CONSUMED' },
      409,
    )
  }

  const body = await req.json().catch(() => ({}))
  const rawEntries = Array.isArray(body?.entries) ? body.entries : []

  if (rawEntries.length > 200) {
    return jsonResponse({ error: 'Demasiadas entradas en el borrador (máximo 200)' }, 400)
  }

  for (const entry of rawEntries) {
    if (typeof entry?.text === 'string' && entry.text.length > 2000) {
      return jsonResponse({ error: 'Una de las entradas supera el límite de 2000 caracteres' }, 400)
    }
  }

  const fallbackEntries: TranscriptEntryFallback[] = rawEntries

  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      // The client may disconnect (tab closed, navigated away) mid-stream —
      // enqueue/close can then throw on an already-closed controller. Guard
      // both so a disconnect never surfaces as an uncaught error here.
      const sendFrame = (payload: unknown) => {
        try {
          controller.enqueue(encoder.encode('data: ' + JSON.stringify(payload) + '\n\n'))
        } catch {
          // Client gone — nothing left to stream to.
        }
      }
      const closeStream = () => {
        try { controller.close() } catch { /* already closed */ }
      }

      try {
        const result = await generateAndPersistDraft({
          admin, appointmentId, profileId, fallbackEntries,
          generate: async (apiKey, model, messages, temperature, maxTokens, options) => {
            if (!supportsStreaming(apiKey, model)) {
              const res = await callAIProvider(apiKey, model, messages, temperature, maxTokens, options)
              sendFrame({ delta: res.reply })
              return res
            }
            return streamAIProvider(
              apiKey, model, messages, temperature, maxTokens,
              (fullText) => sendFrame({ delta: fullText }),
              options,
              req.signal,
            )
          },
        })

        if (!result.ok) {
          sendFrame(result.code ? { error: result.error, code: result.code } : { error: result.error })
          closeStream()
          return
        }

        // The draft was confirmed (became 'consumed') by a different
        // request while this generation was in flight — persistence was
        // refused. Send an error frame, never a 'done' frame with a draft
        // that was silently discarded.
        if (result.superseded) {
          sendFrame({ error: 'El informe ya fue confirmado durante esta generación.', code: 'DRAFT_CONSUMED' })
          closeStream()
          return
        }

        sendFrame(
          result.degraded
            ? { done: true, draft: result.draft, warnings: result.warnings, degraded: true, warning: result.warningMsg }
            : { done: true, draft: result.draft, warnings: result.warnings }
        )
        closeStream()
      } catch (e) {
        console.error('[consultations/draft/stream][POST] Error:', e)
        sendFrame({ error: e instanceof Error ? e.message : 'Error interno' })
        closeStream()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
    },
  })
}
