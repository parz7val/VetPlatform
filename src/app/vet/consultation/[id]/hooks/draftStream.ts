import type { ConsultationDraft } from '@/lib/consultation-draft/contract'
import { parsePartialDraft } from '@/lib/consultation-draft/partial-parser'
import type { SpeechEntry } from '../types'

/**
 * Combines the two warning shapes the draft endpoints can return: `warning`
 * (singular — degraded/migration-pending notice) and `warnings` (plural —
 * per-field validator corrections) into a single displayable string.
 */
export function combineDraftWarnings(data: { warning?: unknown; warnings?: unknown }): string | null {
  const parts: string[] = []
  if (typeof data.warning === 'string' && data.warning.trim().length > 0) parts.push(data.warning)
  if (Array.isArray(data.warnings)) {
    const items = data.warnings.filter((w): w is string => typeof w === 'string' && w.trim().length > 0)
    if (items.length > 0) parts.push(`La IA descartó o corrigió algunos valores: ${items.join('; ')}`)
  }
  return parts.length > 0 ? parts.join(' ') : null
}

interface StreamFramePayload {
  delta?: string
  done?: boolean
  draft?: ConsultationDraft
  warnings?: string[]
  degraded?: boolean
  warning?: string
  error?: string
  code?: string
}

export interface StreamDraftCallbacks {
  signal: AbortSignal
  isDirty: () => boolean
  onDelta: (partial: Partial<ConsultationDraft>) => void
  onDirtyAbort: () => void
  onDone: (draft: ConsultationDraft | null, warning: string | null) => void
}

/**
 * Streams a consultation draft over SSE frames from `streamUrl` and delivers
 * incremental partial previews and the final validated draft.
 */
export async function consumeDraftStream(
  streamUrl: string,
  entries: SpeechEntry[],
  callbacks: StreamDraftCallbacks
): Promise<void> {
  const res = await fetch(streamUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ entries }),
    signal: callbacks.signal,
  })
  if (!res.ok || !res.body) {
    throw new Error('No se pudo iniciar el streaming del borrador')
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let finished = false

  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const frames = buffer.split('\n\n')
    buffer = frames.pop() ?? ''

    for (const frame of frames) {
      for (const line of frame.split('\n')) {
        const trimmed = line.trim()
        if (!trimmed.startsWith('data:')) continue
        const dataStr = trimmed.slice('data:'.length).trim()
        if (!dataStr) continue

        let payload: StreamFramePayload
        try {
          payload = JSON.parse(dataStr)
        } catch {
          continue
        }

        if (payload.error) {
          throw new Error(payload.error)
        }
        if (payload.done) {
          finished = true
          if (callbacks.isDirty()) {
            callbacks.onDirtyAbort()
            return
          }
          callbacks.onDone(payload.draft ?? null, combineDraftWarnings(payload ?? {}))
        } else if (payload.delta !== undefined) {
          if (callbacks.isDirty()) {
            callbacks.onDirtyAbort()
            return
          }
          callbacks.onDelta(parsePartialDraft(payload.delta))
        }
      }
    }
  }

  if (!finished) {
    throw new Error('El streaming del borrador finalizó sin completar')
  }
}
