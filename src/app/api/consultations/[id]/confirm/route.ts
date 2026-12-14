import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { draftToInformesPayload } from '@/lib/consultation-draft/mapper'
import { invalidatePetVaccinesCache } from '@/lib/cache/petVaccinesCache'
import { getLocalDateString } from '@/lib/utils/time'

import type { ConsultationDraft } from '@/lib/consultation-draft/contract'

export const dynamic = 'force-dynamic'

/**
 * POST /api/consultations/[id]/confirm
 *
 * Consolidación resiliente en servidor: Transforma el último borrador durable
 * guardado en `consultation_drafts` en un registro oficial `medical_records`.
 *
 * Resistencia a cortes de red: No depende de que el navegador del cliente envíe
 * un payload JSON gigante al colgar WebRTC. Si la conexión fluctúa al colgar,
 * la API recupera el último borrador guardado en BD en el servidor y lo consolida.
 */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: appointmentId } = await params
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()

    // 1. Verificar perfil del profesional
    const { data: profile } = await admin
      .from('profiles')
      .select('id, role')
      .eq('user_id', user.id)
      .single()

    if (!profile || !['veterinarian', 'superadmin'].includes(profile.role)) {
      return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
    }

    // 2. Obtener cita y verificar pertenencia
    const { data: appt } = await admin
      .from('appointments')
      .select('id, vet_id, pet_id, appointment_date')
      .eq('id', appointmentId)
      .single()

    if (!appt) {
      return NextResponse.json({ error: 'Cita no encontrada' }, { status: 404 })
    }

    if (appt.vet_id !== profile.id && profile.role !== 'superadmin') {
      return NextResponse.json({ error: 'Sin permisos sobre esta cita' }, { status: 403 })
    }

    // 3. Obtener el borrador server-side más reciente
    const { data: draftRow, error: draftErr } = await admin
      .from('consultation_drafts')
      .select('draft, status')
      .eq('appointment_id', appointmentId)
      .maybeSingle()

    if (draftErr || !draftRow || !draftRow.draft) {
      return NextResponse.json({ error: 'No se encontró un borrador previo para consolidar' }, { status: 404 })
    }

    if (draftRow.status === 'consumed') {
      return NextResponse.json({ error: 'El borrador de esta consulta ya fue consolidado previamente' }, { status: 409 })
    }

    const draft = draftRow.draft as ConsultationDraft
    const visitDate = appt.appointment_date
      ? (appt.appointment_date.includes('T') ? getLocalDateString(new Date(appt.appointment_date), 'Europe/Madrid') : appt.appointment_date)
      : getLocalDateString(new Date(), 'Europe/Madrid')

    // 4. Mapear borrador a payload de informes
    const mapResult = draftToInformesPayload(draft, {
      pet_id: appt.pet_id,
      visit_date: visitDate,
    })

    if (!mapResult.ok) {
      return NextResponse.json({ error: mapResult.error }, { status: 400 })
    }

    const payload = mapResult.payload

    // 5. Insertar en medical_records
    const { data: record, error: insertErr } = await admin
      .from('medical_records')
      .insert({
        pet_id: payload.pet_id,
        vet_id: profile.id,
        visit_date: payload.visit_date,
        visit_type: payload.visit_type,
        reason: payload.reason,
        diagnosis: payload.diagnosis,
        prognosis: payload.prognosis,
        treatment: payload.treatment,
        notes: payload.notes,
        next_visit: payload.next_visit,
        medications: payload.medications,
        vaccines: payload.vaccines,
        physical_exam: payload.physical_exam,
        appointment_id: appointmentId,
        booking_id: appointmentId,
        is_published: false,
      })
      .select()
      .single()

    if (insertErr) {
      if (insertErr.code === '23505') {
        // Recuperación de inconsistencia: Si el informe ya existe, 
        // asegurar que el borrador quede como consumido para evitar que el usuario se quede atascado.
        const { error: recoveryErr } = await admin
          .from('consultation_drafts')
          .update({ status: 'consumed', updated_at: new Date().toISOString() })
          .eq('appointment_id', appointmentId)
          
        if (recoveryErr) {
          console.error('[ConsultationConfirm] Error en recuperación de borrador atascado:', recoveryErr.message)
        }
        return NextResponse.json({ error: 'Ya existe un informe creado para esta consulta' }, { status: 409 })
      }
      return NextResponse.json({ error: insertErr.message }, { status: 500 })
    }

    // 6. Marcar el borrador como consumido (sticky)
    const { error: consumeErr } = await admin
      .from('consultation_drafts')
      .update({ status: 'consumed', updated_at: new Date().toISOString() })
      .eq('appointment_id', appointmentId)

    if (consumeErr) {
      console.error('[ConsultationConfirm] Error al marcar borrador como consumido:', consumeErr.message)
      // Pérdida de atomicidad mitigation: Hacemos rollback del medical_record
      if (record?.id) {
        await admin.from('medical_records').delete().eq('id', record.id)
      }
      return NextResponse.json({ error: 'Error de consistencia al consolidar borrador. Cambios revertidos.' }, { status: 500 })
    }

    // 7. Invalidar caché Redis de vacunas de la mascota
    if (payload.pet_id) {
      try {
        await invalidatePetVaccinesCache(payload.pet_id)
      } catch (cacheErr) {
        console.error('[ConsultationConfirm] Non-fatal error invalidating cache:', cacheErr instanceof Error ? cacheErr.message : cacheErr)
      }
    }

    return NextResponse.json({ ok: true, record }, { status: 201 })

  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error interno'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
