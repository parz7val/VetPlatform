import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { invalidatePetVaccinesCache } from '@/lib/cache/petVaccinesCache'

import { canCreateRecordForPet } from '@/lib/informes/record-authorization'
import { validateAppointmentLink } from '@/lib/informes/appointment-link'
import { isVetLinkedToOwner } from '@/lib/informes/vet-owner-link'
import { insertNotification } from '@/lib/notifications/insert'
import { NOTIFICATION_TYPES } from '@/lib/notifications/constants'
import {
  insertPrescriptionForPublish,
  POSTGRES_UNIQUE_VIOLATION,
  POSTGRES_UNDEFINED_COLUMN,
  POSTGREST_UNDEFINED_COLUMN,
} from '@/lib/informes/prescription-idempotency'
import { formatDate } from '@/lib/utils/date'

import { fetchVetInformesDashboard } from '@/services/vet/informes.service'

export async function GET() {
  try {
    const result = await fetchVetInformesDashboard()
    if (!result.success) {
      const status = result.error === 'No autorizado' ? 401 : result.error?.includes('Acceso denegado') ? 403 : 500
      return NextResponse.json({ error: result.error }, { status })
    }
    return NextResponse.json({ reports: result.reports, metrics: result.metrics })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Internal Server Error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()

    const { data: profile } = await admin
      .from('profiles')
      .select('id, role, full_name')
      .eq('user_id', user.id)
      .single()

    if (!profile || !['veterinarian', 'superadmin'].includes(profile.role)) {
      return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
    }

    const body = await req.json().catch(() => ({}))
    const {
      pet_id,
      appointment_id = null,
      visit_date,
      visit_type = 'consultation',
      reason,
      diagnosis = null,
      prognosis = null,
      treatment = null,
      notes = null,
      next_visit = null,
      medications = [],
      vaccines = [],
      physical_exam = {},
      is_published = true,
    } = body

    if (!pet_id || !visit_date || !reason) {
      return NextResponse.json({ error: 'Faltan campos requeridos' }, { status: 400 })
    }

    // ── Authorization: this pet must be the requesting vet's patient ───────
    // OWNER-SCOPED, matching the platform's actual patient-visibility rule
    // (src/app/api/vet/pets/route.ts:18-46, the query that backs the
    // /vet/informes/new picker): a vet may create a record for a pet iff
    // directly assigned to it, or linked to its owner (see
    // src/lib/informes/vet-owner-link.ts). superadmin bypasses, matching the
    // existing pattern in PATCH /api/vet/informes/[id] and .../addenda.
    const {
      data: pet,
      error: petLookupError,
    } = await admin
      .from('pets')
      .select('id, name, owner_id, assigned_vet_id')
      .eq('id', pet_id)
      .maybeSingle()

    if (petLookupError) {
      return NextResponse.json({ error: 'Error al verificar permisos' }, { status: 500 })
    }
    if (!pet) {
      return NextResponse.json({ error: 'Mascota no encontrada' }, { status: 404 })
    }

    const isSuperadmin = profile.role === 'superadmin'
    const isAssignedVet = pet.assigned_vet_id === profile.id

    let vetIsLinkedToOwner = false
    if (!isSuperadmin && !isAssignedVet) {
      const linkResult = await isVetLinkedToOwner(admin, profile.id, pet.owner_id)
      if (linkResult.error) {
        return NextResponse.json({ error: 'Error al verificar permisos' }, { status: 500 })
      }
      vetIsLinkedToOwner = linkResult.linked
    }

    if (!canCreateRecordForPet({ isSuperadmin, isAssignedVet, isVetLinkedToOwner: vetIsLinkedToOwner })) {
      return NextResponse.json(
        { error: 'No puedes crear informes para pacientes que no son tuyos' },
        { status: 403 }
      )
    }

    // ── Optional appointment link ───────────────────────────────────────────
    // The consultation confirm flow sends appointment_id so the record can be
    // tied back to the consultation it came from. Validated before insert:
    // the appointment must exist, belong to this vet, and reference the same
    // pet as the record.
    if (appointment_id) {
      const { data: appt, error: apptLookupError } = await admin
        .from('appointments')
        .select('id, vet_id, pet_id')
        .eq('id', appointment_id)
        .maybeSingle()

      if (apptLookupError) {
        return NextResponse.json({ error: 'Error al verificar permisos' }, { status: 500 })
      }

      const linkDecision = validateAppointmentLink(appt, profile.id, pet_id)
      if (!linkDecision.allow) {
        return NextResponse.json(
          { error: linkDecision.reason, code: linkDecision.code },
          { status: linkDecision.status }
        )
      }
    }

    // Inyectar automáticamente vet_id
    const insertPayload: Record<string, unknown> = {
      pet_id,
      vet_id: profile.id,
      visit_date,
      visit_type,
      reason,
      diagnosis,
      prognosis,
      treatment,
      notes,
      next_visit,
      medications,
      vaccines,
      physical_exam,
      is_published,
    }
    if (appointment_id) insertPayload.appointment_id = appointment_id

    let { data: record, error } = await admin
      .from('medical_records')
      .insert(insertPayload)
      .select()
      .single()

    if (error && appointment_id && (error.code === POSTGREST_UNDEFINED_COLUMN || error.code === POSTGRES_UNDEFINED_COLUMN)) {
      // appointment_id doesn't exist yet (migration 0005 pending). PostgREST
      // reports an unknown payload column as PGRST204, not the Postgres
      // undefined_column (42703) — 42703 is kept as belt-and-braces. Retry
      // without appointment_id so creating a report keeps working
      // pre-migration.
      console.warn('[vet/informes][POST] appointment_id no existe todavía (migración 0005 pendiente); creando informe sin vínculo a la cita.')
      const withoutAppointmentId = { ...insertPayload }
      delete withoutAppointmentId.appointment_id
      ;({ data: record, error } = await admin
        .from('medical_records')
        .insert(withoutAppointmentId)
        .select()
        .single())
    }

    if (error) {
      // The only unique constraint added by this feature is the partial
      // index on medical_records.appointment_id (migration 0005) — scope the
      // friendly 409 to requests that actually sent an appointment_id, so an
      // unrelated 23505 (a different constraint) isn't misreported as "ya
      // existe un informe para esta consulta". Surface it as a real error
      // instead of silently reinterpreting it as a 400.
      if (error.code === POSTGRES_UNIQUE_VIOLATION && appointment_id) {
        return NextResponse.json({ error: 'Ya existe un informe para esta consulta' }, { status: 409 })
      }
      if (error.code === POSTGRES_UNIQUE_VIOLATION) {
        return NextResponse.json({ error: error.message }, { status: 500 })
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    const activeMeds = Array.isArray(medications) ? medications.filter((m: any) => m && m.name) : []
    let prescriptionCreated = false

    if (is_published !== false && activeMeds.length > 0) {
      const rxOutcome = await insertPrescriptionForPublish(admin, {
        pet_id,
        vet_id: profile.id,
        appointment_id: appointment_id || null,
        medications: activeMeds,
        general_notes: `Receta generada automáticamente desde consulta médica del ${formatDate(visit_date, 'short')}.`,
        source_record_id: record.id,
      })
      if (rxOutcome.outcome === 'inserted' || rxOutcome.outcome === 'inserted_without_source_record_id') {
        prescriptionCreated = true
      } else if (rxOutcome.outcome === 'failed') {
        console.error('[vet/informes][POST] Error creating linked prescription:', rxOutcome.error)
      }
    }

    if (is_published !== false && pet?.owner_id) {
      const petName = pet.name ?? 'tu mascota'
      const visitDateStr = visit_date
        ? formatDate(visit_date, { customOptions: { day: 'numeric', month: 'long' } })
        : ''

      await insertNotification(admin, {
        recipient_id: pet.owner_id,
        sender_id: profile.id,
        type: NOTIFICATION_TYPES.RECORD_PUBLISHED,
        title: '📋 Informe médico disponible',
        body: `El Dr/a. ${profile.full_name ?? 'Veterinario'} publicó el informe de consulta de ${petName}${visitDateStr ? ` del ${visitDateStr}` : ''}.`,
        action_url: `/owner/pets/${pet_id}?tab=records`,
        metadata: { record_id: record.id, pet_id },
      })

      if (activeMeds.length > 0 && prescriptionCreated) {
        await insertNotification(admin, {
          recipient_id: pet.owner_id,
          sender_id: profile.id,
          type: NOTIFICATION_TYPES.PRESCRIPTION_READY,
          title: '💊 Receta médica lista',
          body: `La consulta de ${petName} incluye una receta con ${activeMeds.length} medicamento${activeMeds.length > 1 ? 's' : ''}. Toca para ver los detalles.`,
          action_url: `/owner/pets/${pet_id}?tab=records`,
          metadata: { record_id: record.id, pet_id, medication_count: activeMeds.length },
        })
      }
    }

    if (pet_id) {
      await invalidatePetVaccinesCache(pet_id)
    }

    return NextResponse.json({ record })

  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? 'Internal Server Error' }, { status: 500 })
  }
}
