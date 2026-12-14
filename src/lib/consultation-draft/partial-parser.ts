// Preview-only tolerant parser for mid-stream LLM output. This is NOT a
// validator — parseDraft() in ./schema.ts remains the single source of
// truth for anything that gets persisted or trusted. This file only exists
// to give the streaming UI something reasonable to render while tokens are
// still arriving; its output must never reach the database.

import { stripFences } from './schema'
import type { ConsultationDraft } from './contract'

const SCALAR_KEYS = ['reason', 'diagnosis', 'treatment', 'prognosis', 'notes', 'visit_type', 'next_visit'] as const

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
}

// Walks the string char-by-char, tracking open `{`/`[` and string state, and
// appends whatever closing tokens are needed to make a truncated streaming
// JSON fragment parseable. There's no partial-JSON dependency in this
// project and the draft shape is small/known, so a hand-rolled closer is
// simpler than pulling in a library just for this preview-only path.
function closePartialJson(s: string): string {
  const stack: Array<'{' | '['> = []
  let inString = false
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (inString) {
      if (ch === '\\') { i++; continue } // skip the escaped char so it can't toggle inString
      if (ch === '"') inString = false
      continue
    }
    if (ch === '"') { inString = true; continue }
    if (ch === '{' || ch === '[') { stack.push(ch); continue }
    if (ch === '}' || ch === ']') { stack.pop(); continue }
  }
  let closer = inString ? '"' : ''
  for (let i = stack.length - 1; i >= 0; i--) {
    closer += stack[i] === '{' ? '}' : ']'
  }
  return s + closer
}

// Last-resort fallback: pull known top-level scalar fields out with regex,
// tolerating an unterminated trailing string (the value that's still
// streaming in). Nested/array fields (exam, medications, vaccines) are too
// fragile for blind regex extraction and are deliberately skipped here.
function extractScalarFields(s: string): Partial<ConsultationDraft> {
  const out: Record<string, unknown> = {}
  for (const key of SCALAR_KEYS) {
    const re = new RegExp('"' + key + '"\\s*:\\s*"([^"\\\\]*(?:\\\\.[^"\\\\]*)*)')
    const m = s.match(re)
    if (m) out[key] = m[1]
  }
  return out as Partial<ConsultationDraft>
}

/**
 * Tolerant, preview-only parse of a (possibly truncated) streaming LLM
 * response. Never throws. Never validates — callers must treat the result
 * as a display-only preview, not as data safe to persist.
 */
export function parsePartialDraft(raw: string): Partial<ConsultationDraft> {
  const stripped = stripFences(raw)
  if (stripped.trim().length === 0) return {}

  try {
    const value = JSON.parse(stripped)
    if (isPlainObject(value)) return value as Partial<ConsultationDraft>
  } catch {
    // Not valid JSON yet (still streaming) — fall through to the closer.
  }

  try {
    const value = JSON.parse(closePartialJson(stripped))
    if (isPlainObject(value)) return value as Partial<ConsultationDraft>
  } catch {
    // Still not parseable — fall through to field-by-field extraction.
  }

  return extractScalarFields(stripped)
}
