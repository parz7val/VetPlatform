/**
 * patch-guard — pure decision function for PATCH /api/vet/informes/[id].
 *
 * A published medical_records row is a clinical-legal document: it MUST NEVER
 * be un-published or have its content mutated. This module is the single
 * source of truth for that invariant so the route handler never has to
 * freehand the rule (and so it is unit-testable without touching Supabase).
 *
 * Rules:
 *   published=true  + any content field       -> 409 RECORD_PUBLISHED (corrections go through /addenda)
 *   published=true  + is_published:false       -> 409 PUBLISH_IS_TERMINAL
 *   published=true  + is_published:true only    -> 200 noop (idempotent republish, no side effects)
 *   published=false + content field(s)          -> 200 update
 *   published=false + is_published:true         -> 200 publish (content applied, then transition)
 *   anything else / empty / non-allowlisted only -> 400 EMPTY_PATCH
 */

/** Content fields editable while a record is a draft. Never spread req.body — always pick from this list. */
export const MEDICAL_RECORD_CONTENT_FIELDS = [
  'visit_date',
  'visit_type',
  'reason',
  'diagnosis',
  'prognosis',
  'treatment',
  'notes',
  'next_visit',
  'medications',
  'vaccines',
  'physical_exam',
] as const

export type MedicalRecordContentField = (typeof MEDICAL_RECORD_CONTENT_FIELDS)[number]

export interface ExistingMedicalRecord {
  is_published: boolean
}

export interface PatchGuardBody {
  is_published?: unknown
  [key: string]: unknown
}

export type PatchDecisionCode =
  | 'EMPTY_PATCH'
  | 'INVALID_IS_PUBLISHED'
  | 'RECORD_PUBLISHED'
  | 'PUBLISH_IS_TERMINAL'

export type PatchDecision =
  | {
      allow: true
      /** 'publish' triggers the atomic one-way flip + side effects (prescription/notifications). */
      action: 'publish' | 'update' | 'noop'
      /** Only present when the caller explicitly sent is_published. */
      is_published?: boolean
      /** Allowlisted content fields present in the request body, ready to spread into the DB update. */
      contentPatch: Partial<Record<MedicalRecordContentField, unknown>>
    }
  | {
      allow: false
      status: 400 | 409
      code: PatchDecisionCode
      reason: string
    }

export function pickContentPatch(body: PatchGuardBody): Partial<Record<MedicalRecordContentField, unknown>> {
  const patch: Partial<Record<MedicalRecordContentField, unknown>> = {}
  for (const field of MEDICAL_RECORD_CONTENT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      patch[field] = body[field]
    }
  }
  return patch
}

export function evaluatePatch(existing: ExistingMedicalRecord, body: PatchGuardBody): PatchDecision {
  const wantsPublishChange = Object.prototype.hasOwnProperty.call(body, 'is_published')
  const nextIsPublished = body.is_published

  if (wantsPublishChange && typeof nextIsPublished !== 'boolean') {
    return {
      allow: false,
      status: 400,
      code: 'INVALID_IS_PUBLISHED',
      reason: 'El campo is_published debe ser booleano',
    }
  }

  const contentPatch = pickContentPatch(body)
  const hasContentFields = Object.keys(contentPatch).length > 0

  if (!wantsPublishChange && !hasContentFields) {
    return {
      allow: false,
      status: 400,
      code: 'EMPTY_PATCH',
      reason: 'No se proporcionaron campos válidos para actualizar',
    }
  }

  if (existing.is_published) {
    // Published record: content is immutable, no exceptions.
    if (hasContentFields) {
      return {
        allow: false,
        status: 409,
        code: 'RECORD_PUBLISHED',
        reason: 'El informe ya está publicado y es un documento clínico-legal inmutable. Las correcciones deben registrarse como una adenda.',
      }
    }
    if (wantsPublishChange && nextIsPublished === false) {
      return {
        allow: false,
        status: 409,
        code: 'PUBLISH_IS_TERMINAL',
        reason: 'Un informe publicado no puede despublicarse.',
      }
    }
    // Only remaining case: is_published:true resent on an already-published record.
    // Idempotent no-op — no DB write, no prescription, no notification.
    return { allow: true, action: 'noop', contentPatch: {} }
  }

  // Draft record.
  if (wantsPublishChange && nextIsPublished === true) {
    return { allow: true, action: 'publish', is_published: true, contentPatch }
  }

  return {
    allow: true,
    action: 'update',
    ...(wantsPublishChange ? { is_published: nextIsPublished as boolean } : {}),
    contentPatch,
  }
}
