// Pure mapper: ConsultationDraft -> POST /api/vet/informes payload shape.
// The informes route (src/app/api/vet/informes/route.ts) requires
// pet_id, visit_date, reason — everything else is optional. This mapper
// only shapes data; it does not call fetch.

import type { ConsultationDraft } from './contract'

export interface InformesPayload {
  pet_id: string
  visit_date: string
  visit_type: string
  reason: string
  diagnosis: string | null
  prognosis: string | null
  treatment: string | null
  notes: string | null
  next_visit: string | null
  medications: Array<{ name: string; dose: string; route?: string; frequency: string; duration: string }>
  vaccines: Array<{ name: string; lot: string; next_date: string; expiration_date?: string; dose_type?: string }>
  physical_exam: ConsultationDraft['exam']
}

export type MapDraftResult =
  | { ok: true; payload: InformesPayload }
  | { ok: false; error: string }

export function draftToInformesPayload(
  draft: ConsultationDraft,
  ctx: { pet_id: string; visit_date: string },
): MapDraftResult {
  if (!ctx.pet_id) return { ok: false, error: 'Falta pet_id' }
  if (!ctx.visit_date) return { ok: false, error: 'Falta visit_date' }
  const reason = draft.reason?.trim()
  if (!reason) return { ok: false, error: 'El informe requiere un motivo de consulta (reason)' }

  return {
    ok: true,
    payload: {
      pet_id: ctx.pet_id,
      visit_date: ctx.visit_date,
      visit_type: draft.visit_type,
      reason,
      diagnosis: draft.diagnosis,
      prognosis: draft.prognosis,
      treatment: draft.treatment,
      notes: draft.notes,
      next_visit: draft.next_visit,
      medications: draft.medications.map((m) => ({ name: m.name, dose: m.dose, route: m.route, frequency: m.frequency, duration: m.duration })),
      vaccines: draft.vaccines.map((v) => ({ name: v.name, lot: v.lot, next_date: v.next_date, expiration_date: v.expiration_date, dose_type: v.dose_type })),
      physical_exam: draft.exam,
    },
  }
}
