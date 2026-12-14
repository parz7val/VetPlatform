// Single source of truth for the AI-generated clinical draft shape and its
// enum literals. Imported by BOTH the prompt builder (prompt.ts) and the
// validator (schema.ts) so a prompt advertising an option the informe form
// can't render is impossible by construction. Mirrors the field contract of
// src/app/vet/(protected)/informes/new/page.tsx exactly — the draft is
// consumed by mapping it 1:1 onto that form (see mapper.ts).

export const VISIT_TYPES = ['consultation', 'inmediata', 'surgery', 'followup', 'vaccination', 'checkup'] as const
export type VisitType = (typeof VISIT_TYPES)[number]

export const GENERAL_STATES = ['Bueno', 'Regular', 'Malo', 'Crítico'] as const
export const MUCOUS_OPTIONS = ['Normales', 'Pálidas', 'Ictéricas', 'Cianóticas', 'Congestionadas'] as const
export const HYDRATION_OPTIONS = [
  'Normal',
  'Deshidratación leve (<5%)',
  'Deshidratación moderada (5-8%)',
  'Deshidratación grave (>8%)',
] as const

// The five-level scale used by the six body systems in the physical exam.
// 'N/E' ("No Evaluado" / not evaluated) is the TRUTHFUL safe default for
// anything the transcript didn't cover — never a guess.
export const SYSTEM_STATUS = ['Normal', 'Leve', 'Moderado', 'Grave', 'N/E'] as const
export type SystemStatus = (typeof SYSTEM_STATUS)[number]

export const MED_ROUTES = ['Oral', 'IV', 'IM', 'SC', 'Tópica', 'Oftálmica', 'Ótica'] as const
export const DOSE_TYPES = ['1', '2', 'refuerzo', 'unica'] as const

export const BODY_SYSTEM_FIELDS = [
  'cardiovascular',
  'respiratory',
  'digestive',
  'musculoskeletal',
  'skin',
  'lymph_nodes',
] as const
export type BodySystemField = (typeof BODY_SYSTEM_FIELDS)[number]

export const VITAL_FIELDS = ['weight', 'temperature', 'heart_rate', 'respiratory_rate'] as const
export type VitalField = (typeof VITAL_FIELDS)[number]

// Vitals are ALWAYS a string (never null) and default to '' when the
// transcript doesn't support a number — this is the single most dangerous
// output surface (a hallucinated temperature/dose), so it must be
// structurally impossible for a non-finite value to pass through.
export interface DraftExam {
  weight: string
  temperature: string
  heart_rate: string
  respiratory_rate: string
  general_state: string
  mucous: string
  hydration: string
  lymph_nodes: string
  cardiovascular: string
  respiratory: string
  digestive: string
  musculoskeletal: string
  skin: string
  other: string
  /** Preserves original raw unvalidated AI inputs when a vital is discarded due to out-of-range checks */
  unvalidated_raw?: Record<string, string>
}

export interface DraftMedication {
  name: string
  dose: string
  route: string
  frequency: string
  duration: string
}

export interface DraftVaccine {
  name: string
  lot: string
  next_date: string
  expiration_date: string
  dose_type: string
}

// Top-level narrative/date fields use `string | null` — missing or
// wrong-typed input becomes null (never dropped, never guessed). Vitals and
// exam enums stay `string` (see DraftExam) because they hydrate <select>
// and <input> controlled values directly.
export interface ConsultationDraft {
  visit_type: VisitType
  reason: string | null
  diagnosis: string | null
  prognosis: string | null
  treatment: string | null
  notes: string | null
  next_visit: string | null
  exam: DraftExam
  medications: DraftMedication[]
  vaccines: DraftVaccine[]
}

export const MAX_LIST_ITEMS = 20

export function emptyDraft(): ConsultationDraft {
  return {
    visit_type: 'consultation',
    reason: null,
    diagnosis: null,
    prognosis: null,
    treatment: null,
    notes: null,
    next_visit: null,
    exam: {
      weight: '', temperature: '', heart_rate: '', respiratory_rate: '',
      general_state: '', mucous: '', hydration: '', lymph_nodes: '',
      cardiovascular: '', respiratory: '', digestive: '', musculoskeletal: '', skin: '', other: '',
    },
    medications: [],
    vaccines: [],
  }
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/
export function isIsoDate(v: unknown): v is string {
  return typeof v === 'string' && ISO_DATE_RE.test(v)
}
