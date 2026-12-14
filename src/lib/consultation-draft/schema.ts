// parseDraft() is THE validator that makes AI draft generation safe — see
// design.md section G ("the validator is the contract"). Pure, no I/O.
//
// Pipeline: strip markdown fences -> JSON.parse -> (on failure) first-`{`-
// to-last-`}` retry -> normalize field by field, NEVER spread the raw
// object. Unknown keys are dropped implicitly (we only ever read named
// keys). Invalid enums fall back to a safe default, never pass through.
// Every coercion is recorded in `warnings` so a drifting model is visible.

import {
  VISIT_TYPES, GENERAL_STATES, MUCOUS_OPTIONS, HYDRATION_OPTIONS, SYSTEM_STATUS,
  MED_ROUTES, DOSE_TYPES, BODY_SYSTEM_FIELDS, MAX_LIST_ITEMS, isIsoDate,
  type ConsultationDraft, type DraftExam, type DraftMedication, type DraftVaccine, type VisitType,
} from './contract'

export type ParseDraftResult =
  | { ok: true; draft: ConsultationDraft; warnings: string[] }
  | { ok: false; errors: string[] }

export function stripFences(raw: string): string {
  const trimmed = raw.trim()
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
  return fenced ? fenced[1].trim() : trimmed
}

function tryParseJson(raw: string): { value: unknown } | null {
  const stripped = stripFences(raw)
  try {
    return { value: JSON.parse(stripped) }
  } catch {
    const start = stripped.indexOf('{')
    const end = stripped.lastIndexOf('}')
    if (start === -1 || end === -1 || end <= start) return null
    try {
      return { value: JSON.parse(stripped.slice(start, end + 1)) }
    } catch {
      return null
    }
  }
}

function asRecord(v: unknown): Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
}

function normString(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const t = v.trim()
  return t.length > 0 ? t : null
}

function normStringDefault(v: unknown): string {
  return normString(v) ?? ''
}

function normEnum(v: unknown, allowed: readonly string[], fallback: string, warnings: string[], field: string): string {
  if (typeof v === 'string' && allowed.includes(v)) return v
  if (v !== undefined && v !== null && v !== '') warnings.push(`${field}: valor inválido "${String(v)}" reemplazado por "${fallback}"`)
  return fallback
}

// Per-vital plausibility ranges — out-of-range values are almost always a
// hallucinated/mistyped number (e.g. a temperature of 380°C), not a real
// measurement, so they are discarded (warn + '') rather than trusted.
const VITAL_RANGES: Record<string, { min: number; max: number }> = {
  weight: { min: 0.05, max: 150 },
  temperature: { min: 30, max: 45 },
  heart_rate: { min: 20, max: 400 },
  respiratory_rate: { min: 4, max: 200 },
}

function extractNumber(v: string | number): number {
  if (typeof v === 'number') return v
  const cleaned = String(v).trim().replace(',', '.')
  const match = cleaned.match(/[-+]?\d*\.?\d+/)
  return match ? Number(match[0]) : NaN
}

function normVital(v: unknown, field: string, warnings: string[], unvalidatedRawMap?: Record<string, string>): string {
  if (v === undefined || v === null || v === '') return ''
  if (typeof v !== 'string' && typeof v !== 'number') {
    warnings.push(`${field}: tipo inválido "${typeof v}" descartado`)
    return ''
  }
  const rawStr = String(v)
  const n = extractNumber(v)
  const vitalKey = field.replace(/^exam\./, '')
  if (!Number.isFinite(n)) {
    warnings.push(`${field}: valor no numérico "${rawStr}" descartado`)
    if (unvalidatedRawMap) unvalidatedRawMap[vitalKey] = rawStr
    return ''
  }
  if (n < 0) {
    warnings.push(`${field}: valor negativo "${rawStr}" descartado`)
    if (unvalidatedRawMap) unvalidatedRawMap[vitalKey] = rawStr
    return ''
  }
  const range = VITAL_RANGES[vitalKey]
  if (range && (n < range.min || n > range.max)) {
    warnings.push(`${field}: valor fuera de rango plausible (${n}) descartado`)
    if (unvalidatedRawMap) unvalidatedRawMap[vitalKey] = rawStr
    return ''
  }
  return String(n)
}

function normVisitType(v: unknown, warnings: string[]): VisitType {
  return normEnum(v, VISIT_TYPES, 'consultation', warnings, 'visit_type') as VisitType
}

function normDate(v: unknown, field: string, warnings: string[]): string {
  if (v === undefined || v === null || v === '') return ''
  if (isIsoDate(v)) return v
  warnings.push(`${field}: fecha inválida "${String(v)}" descartada`)
  return ''
}

function normExam(raw: unknown, warnings: string[]): DraftExam {
  const r = asRecord(raw)
  const unvalidatedRawMap: Record<string, string> = {}

  const exam: DraftExam = {
    weight: normVital(r.weight, 'exam.weight', warnings, unvalidatedRawMap),
    temperature: normVital(r.temperature, 'exam.temperature', warnings, unvalidatedRawMap),
    heart_rate: normVital(r.heart_rate, 'exam.heart_rate', warnings, unvalidatedRawMap),
    respiratory_rate: normVital(r.respiratory_rate, 'exam.respiratory_rate', warnings, unvalidatedRawMap),
    general_state: normEnum(r.general_state, GENERAL_STATES, '', warnings, 'exam.general_state'),
    mucous: normEnum(r.mucous, MUCOUS_OPTIONS, '', warnings, 'exam.mucous'),
    hydration: normEnum(r.hydration, HYDRATION_OPTIONS, '', warnings, 'exam.hydration'),
    lymph_nodes: '', cardiovascular: '', respiratory: '', digestive: '', musculoskeletal: '', skin: '',
    other: normStringDefault(r.other),
  }

  if (Object.keys(unvalidatedRawMap).length > 0) {
    exam.unvalidated_raw = unvalidatedRawMap
  }

  for (const field of BODY_SYSTEM_FIELDS) {
    exam[field] = normEnum(r[field], SYSTEM_STATUS, 'N/E', warnings, `exam.${field}`)
  }
  return exam
}

function normMedications(raw: unknown, warnings: string[]): DraftMedication[] {
  if (!Array.isArray(raw)) return []
  const items = raw.slice(0, MAX_LIST_ITEMS)
  const out: DraftMedication[] = []
  for (const item of items) {
    const r = asRecord(item)
    const name = normString(r.name)
    if (!name) continue // nameless items dropped
    out.push({
      name,
      dose: normStringDefault(r.dose),
      route: normEnum(r.route, MED_ROUTES, '', warnings, 'medications[].route'),
      frequency: normStringDefault(r.frequency),
      duration: normStringDefault(r.duration),
    })
  }
  if (Array.isArray(raw) && raw.length > MAX_LIST_ITEMS) {
    warnings.push(`medications: ${raw.length} items recibidos, truncado a ${MAX_LIST_ITEMS}`)
  }
  return out
}

function normVaccines(raw: unknown, warnings: string[]): DraftVaccine[] {
  if (!Array.isArray(raw)) return []
  const items = raw.slice(0, MAX_LIST_ITEMS)
  const out: DraftVaccine[] = []
  for (const item of items) {
    const r = asRecord(item)
    const name = normString(r.name)
    if (!name) continue
    out.push({
      name,
      lot: normStringDefault(r.lot),
      next_date: normDate(r.next_date, 'vaccines[].next_date', warnings),
      expiration_date: normDate(r.expiration_date, 'vaccines[].expiration_date', warnings),
      dose_type: normEnum(r.dose_type, DOSE_TYPES, '', warnings, 'vaccines[].dose_type'),
    })
  }
  if (Array.isArray(raw) && raw.length > MAX_LIST_ITEMS) {
    warnings.push(`vaccines: ${raw.length} items recibidos, truncado a ${MAX_LIST_ITEMS}`)
  }
  return out
}

/**
 * Parse and validate a raw LLM response into a ConsultationDraft. Never
 * throws. Field-by-field normalization only — the raw object is never
 * spread into the result.
 */
export function parseDraft(raw: string): ParseDraftResult {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return { ok: false, errors: ['Respuesta vacía del proveedor de IA'] }
  }

  const parsed = tryParseJson(raw)
  if (!parsed) {
    return { ok: false, errors: ['No se pudo interpretar la respuesta como JSON'] }
  }
  if (parsed.value === null || typeof parsed.value !== 'object' || Array.isArray(parsed.value)) {
    return { ok: false, errors: ['La respuesta no es un objeto JSON válido'] }
  }
  const r = asRecord(parsed.value)

  const warnings: string[] = []
  const draft: ConsultationDraft = {
    visit_type: normVisitType(r.visit_type, warnings),
    reason: normString(r.reason),
    diagnosis: normString(r.diagnosis),
    prognosis: normString(r.prognosis),
    treatment: normString(r.treatment),
    notes: normString(r.notes),
    next_visit: normDate(r.next_visit, 'next_visit', warnings) || null,
    exam: normExam(r.exam, warnings),
    medications: normMedications(r.medications, warnings),
    vaccines: normVaccines(r.vaccines, warnings),
  }

  return { ok: true, draft, warnings }
}
