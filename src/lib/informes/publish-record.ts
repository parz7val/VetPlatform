import { insertNotification } from '@/lib/notifications/insert'
import { NOTIFICATION_TYPES } from '@/lib/notifications/constants'
import {
  insertPrescriptionForPublish,
  wonPublishRace,
} from '@/lib/informes/prescription-idempotency'
import { formatDate } from '@/lib/utils/date'
import { pickContentPatch } from '@/lib/informes/patch-guard'

export interface PublishRecordParams {
  admin: any
  recordId: string
  profile: { id: string; role: string; full_name?: string | null }
  contentPatch?: Record<string, unknown>
}

export interface PublishRecordResult {
  ok: boolean
  record?: any
  error?: string
  code?: string
  status?: number
  prescriptionCreated?: boolean
  alreadyPublished?: boolean
}

/**
 * Publishes a medical record adhering to ADR-5 invariants:
 * 1. Atomic one-way state transition (`.not('is_published', 'is', true)`).
 * 2. Idempotent prescription generation linked by `source_record_id`.
 * 3. Notification dispatch to pet owner (RECORD_PUBLISHED and PRESCRIPTION_READY).
 */
export async function publishRecord({
  admin,
  recordId,
  profile,
  contentPatch,
}: PublishRecordParams): Promise<PublishRecordResult> {
  // 1. Pre-fetch existing record for authorization and state check
  const { data: existingRecord, error: lookupErr } = await admin
    .from('medical_records')
    .select('*')
    .eq('id', recordId)
    .maybeSingle()

  if (lookupErr) {
    console.error('[publishRecord] Error:', lookupErr.message)
    return { ok: false, error: 'Error interno del servidor', status: 500 }
  }

  if (!existingRecord) {
    return { ok: false, error: 'Informe no encontrado', status: 404 }
  }

  if (existingRecord.vet_id !== profile.id && profile.role !== 'superadmin') {
    return { ok: false, error: 'No tienes permisos para modificar este informe', status: 403 }
  }

  // Idempotent: already published
  if (existingRecord.is_published === true) {
    return { ok: true, record: existingRecord, alreadyPublished: true }
  }

  // 2. Atomic publish update (strictly allowlist contentPatch to prevent Mass Assignment via admin client)
  const sanitizedPatch = contentPatch ? pickContentPatch(contentPatch) : {}
  const basePublishPatch: Record<string, unknown> = {
    ...sanitizedPatch,
    is_published: true,
    published_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }

  const attemptPublish = (payload: Record<string, unknown>) =>
    admin
      .from('medical_records')
      .update(payload)
      .eq('id', recordId)
      .not('is_published', 'is', true)
      .select()

  let { data: publishedRows, error: publishError } = await attemptPublish(basePublishPatch)

  if (publishError && (publishError.code === 'PGRST204' || publishError.code === '42703')) {
    console.warn('[publishRecord] published_at no existe todavía (migración 0001 pendiente); publicando sin timestamp.')
    const withoutPublishedAt = { ...basePublishPatch }
    delete withoutPublishedAt.published_at
    ;({ data: publishedRows, error: publishError } = await attemptPublish(withoutPublishedAt))
  }

  if (publishError) {
    console.error('[publishRecord] Error al publicar:', publishError.message)
    return { ok: false, error: 'Error interno del servidor al publicar', status: 500 }
  }

  if (!wonPublishRace(publishedRows)) {
    const { data: reloaded, error: reloadedError } = await admin
      .from('medical_records')
      .select()
      .eq('id', recordId)
      .maybeSingle()

    if (reloadedError) {
      console.error('[publishRecord] Error al recargar:', reloadedError.message)
      return { ok: false, error: 'Error interno del servidor al recargar', status: 500 }
    }

    if (!reloaded) {
      return { ok: false, error: 'Informe no encontrado', status: 404 }
    }

    if (reloaded.is_published !== true) {
      return { ok: false, error: 'No se pudo publicar el informe', status: 409 }
    }

    return { ok: true, record: reloaded, alreadyPublished: true }
  }

  const record = publishedRows![0]
  const rawMeds = Array.isArray(record.medications) ? record.medications : []
  const activeMeds = rawMeds.filter((m: any) => m && (typeof m === 'object' ? m.name : false))
  let prescriptionCreated = false

  // 3. Generate linked prescription if medications exist
  if (activeMeds.length > 0) {
    const visitDateStr = record.visit_date
      ? formatDate(record.visit_date, 'short')
      : ''
    const rxOutcome = await insertPrescriptionForPublish(admin, {
      pet_id: record.pet_id,
      vet_id: record.vet_id,
      medications: activeMeds,
      general_notes: `Receta generada automáticamente al publicar la consulta médica${visitDateStr ? ` del ${visitDateStr}` : ''}.`,
      source_record_id: recordId,
      appointment_id: record.appointment_id ?? null,
    })

    if (rxOutcome.outcome === 'inserted' || rxOutcome.outcome === 'inserted_without_source_record_id') {
      prescriptionCreated = true
    } else if (rxOutcome.outcome === 'skipped_duplicate') {
      console.info('[publishRecord] Receta ya emitida para este informe, se omite duplicado.')
    } else if (rxOutcome.outcome === 'failed') {
      console.error('[publishRecord] Error creating prescription on publish:', rxOutcome.error)
    }
  }

  // 4. Notify pet owner
  const { data: pet, error: petError } = await admin
    .from('pets')
    .select('owner_id, name')
    .eq('id', record.pet_id)
    .maybeSingle()

  if (petError) {
    console.error('[publishRecord] Error fetching pet:', petError.message)
  }

  if (pet?.owner_id) {
    const petName = pet.name ?? 'tu mascota'
    const visitDateStr = record.visit_date
      ? formatDate(record.visit_date, { customOptions: { day: 'numeric', month: 'long' } })
      : ''

    await insertNotification(admin, {
      recipient_id: pet.owner_id,
      sender_id: profile.id,
      type: NOTIFICATION_TYPES.RECORD_PUBLISHED,
      title: '📋 Informe médico disponible',
      body: `El Dr/a. ${profile.full_name ?? 'Veterinario'} publicó el informe de consulta de ${petName}${visitDateStr ? ` del ${visitDateStr}` : ''}.`,
      action_url: `/owner/pets/${record.pet_id}?tab=historial`,
      metadata: { record_id: recordId, pet_id: record.pet_id },
    })

    if (activeMeds.length > 0 && prescriptionCreated) {
      await insertNotification(admin, {
        recipient_id: pet.owner_id,
        sender_id: profile.id,
        type: NOTIFICATION_TYPES.PRESCRIPTION_READY,
        title: '💊 Receta médica lista',
        body: `La consulta de ${petName} incluye una receta con ${activeMeds.length} medicamento${activeMeds.length > 1 ? 's' : ''}. Toca para ver los detalles.`,
        action_url: `/owner/pets/${record.pet_id}?tab=recetas`,
        metadata: { record_id: recordId, pet_id: record.pet_id, medication_count: activeMeds.length },
      })
    }
  }

  return { ok: true, record, prescriptionCreated }
}
