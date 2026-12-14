import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { formatDate, formatAppointmentSlot } from '@/lib/utils/date'
import { isAppointmentPastOrFuture } from '@/lib/utils/time'
import { resend } from '@/lib/email'

const URGENCY_LABELS: Record<string, { label: string; color: string; emoji: string }> = {
  normal:     { label: 'Normal',     color: '#16a34a', emoji: '🟢' },
  urgente:    { label: 'Inmediata',  color: '#b07800', emoji: '🟡' },
  emergencia: { label: 'Emergencia', color: '#dc2626', emoji: '🔴' },
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const body = await req.json().catch(() => ({}))
    const {
      pet_id, appointment_date, appointment_time, reason,
      urgency = 'normal',
      // New flow fields
      vet_id:    bodyVetId,
      appointment_type,
      modality,
      // Legacy field
      is_virtual = modality === 'videollamada' ? true : false,
    } = body
    if (!pet_id || !appointment_date || !appointment_time || !reason)
      return NextResponse.json({ error: 'Faltan datos' }, { status: 400 })

    const admin = createAdminClient()

    const { data: profile, error: profileError } = await admin.from('profiles').select('id, role, full_name, email').eq('user_id', user.id).maybeSingle()
    if (profileError) console.error('[appointments/POST] Error fetching profile:', profileError.message)
    if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

    const { data: pet, error: petError } = await admin.from('pets')
      .select('name, species, owner_id, assigned_vet_id')
      .eq('id', pet_id)
      .single()
    if (petError) console.error('[appointments/POST] Error fetching pet:', petError.message)
    if (!pet) return NextResponse.json({ error: 'Mascota no encontrada' }, { status: 404 })

    if (profile.role === 'pet_owner') {
      if (pet.owner_id !== profile.id)
        return NextResponse.json({ error: 'Sin acceso a esta mascota' }, { status: 403 })
    } else if (profile.role === 'veterinarian') {
      if (pet.assigned_vet_id !== profile.id)
        return NextResponse.json({ error: 'Sin acceso a esta mascota' }, { status: 403 })
    }

    // Verify veterinarian exists if specified
    let targetVetEmail: string | null = null
    let targetVetName: string | null = null
    let vetTz = 'Europe/Madrid'

    if (bodyVetId) {
      const { data: vetProfile, error: vetProfileError } = await admin
        .from('profiles')
        .select('id, user_id, email, full_name, timezone')
        .eq('id', bodyVetId)
        .single()
      if (vetProfileError) console.error('[appointments/POST] Error fetching vet profile:', vetProfileError.message)

      if (!vetProfile) {
        return NextResponse.json({ error: 'Veterinario no encontrado' }, { status: 404 })
      }
      targetVetEmail = vetProfile.email
      targetVetName = vetProfile.full_name
      vetTz = (vetProfile as any)?.timezone || 'Europe/Madrid'
    } else {
      return NextResponse.json({ error: 'Debe especificar un veterinario' }, { status: 400 })
    }

    // Fast-fail: prevent booking past dates or times
    if (isAppointmentPastOrFuture(appointment_date, appointment_time, new Date(), vetTz) === 'past') {
      return NextResponse.json({ error: 'No es posible agendar citas en fechas u horarios que ya han transcurrido.' }, { status: 400 })
    }

    // Acquire lock to prevent double booking
    const { acquireAppointmentLock, releaseAppointmentLock } = await import('@/lib/cache/appointmentLock')
    const { id: profileId, email: profileEmail, full_name: profileFullName } = profile

    const lock = await acquireAppointmentLock(bodyVetId, appointment_date, appointment_time, profileId, 30)
    if (!lock.acquired && lock.reason === 'locked') {
      return NextResponse.json({ error: 'Este turno está siendo reservado en este momento. Por favor selecciona otro o reintenta en unos segundos.' }, { status: 409 })
    }

    let appt;
    let error;

    try {
      // Verificar que el slot no esté ocupado para el veterinario
      // Previene DOS: Solo bloquea citas 'pending' creadas en los últimos 15 min
      const fifteenMinsAgo = new Date(Date.now() - 15 * 60000).toISOString()
      const query = admin.from('appointments')
        .select('id')
        .eq('appointment_date', appointment_date)
        .eq('appointment_time', appointment_time)
        .eq('vet_id', bodyVetId)
        .or(`status.eq.confirmed,and(status.eq.pending,created_at.gte.${fifteenMinsAgo})`)

      const { data: existing, error: existingError } = await query.limit(1)

      if (existingError) {
        console.error('[appointments/POST] Error verificando disponibilidad:', existingError.message)
        return NextResponse.json({ error: 'Error interno al validar disponibilidad' }, { status: 500 })
      }

      if (existing && existing.length > 0)
        return NextResponse.json({ error: 'Ese horario ya está reservado' }, { status: 409 })

      const insertRes = await admin.from('appointments').insert({
        pet_id,
        owner_id:         pet.owner_id,
        vet_id:           bodyVetId,
        appointment_date,
        appointment_time,
        reason,
        appointment_type: (appointment_type as string | undefined) ?? undefined,
        modality:         (modality as string | undefined) ?? undefined,
        is_virtual:       Boolean(is_virtual),
      }).select().single()

      appt = insertRes.data;
      error = insertRes.error;
    } finally {
      await releaseAppointmentLock(bodyVetId, appointment_date, appointment_time, profileId)
    }

    if (error) {
      console.error('[appointments/POST] Error inserting appointment:', error.message)
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    // Inyectar notificación in-app para el veterinario asignado
    if (appt) {
      const timeFormatted = formatAppointmentSlot(appointment_date, appointment_time, { modality: is_virtual ? 'videollamada' : 'presencial', clinicTimeZone: vetTz })
      const dateFormatted = formatDate(appointment_date, { customOptions: { day: 'numeric', month: 'long' } })
      const bodyMsg = `${profileFullName ?? 'Un tutor'} solicitó cita para ${pet.name} el ${dateFormatted} a las ${timeFormatted}.`
      
      if (bodyVetId) {
        // Notificación dirigida a un veterinario específico
        const { error: notifError } = await admin.from('notifications').insert({
          recipient_id: bodyVetId,
          sender_id: profileId,
          type: 'appointment_request',
          title: 'Nueva Solicitud de Cita 📅',
          body: bodyMsg,
          action_url: `/vet/appointments/pending/${appt.id}`,
          metadata: {
            appointment_id: appt.id,
            pet_id: pet_id,
          }
        })
        if (notifError) console.error('[appointments/POST] Error inserting notification:', notifError.message)
      }
    }

    if (process.env.RESEND_API_KEY) {
      try {
        const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://example.com'
        const recipientName = targetVetName ?? 'el veterinario'
        const urg = URGENCY_LABELS[urgency] ?? URGENCY_LABELS.normal
        const dateFormatted = formatDate(appointment_date, 'full')
        const timeFormatted = formatAppointmentSlot(appointment_date, appointment_time, { modality: is_virtual ? 'videollamada' : 'presencial', clinicTimeZone: vetTz })

        const urgencyBlock = `<div style="background:${urg.color}15;border-left:3px solid ${urg.color};border-radius:6px;padding:10px 14px;margin:10px 0">
          <p style="margin:0;font-size:13px;color:${urg.color};font-weight:700">${urg.emoji} Urgencia: ${urg.label}</p>
        </div>`

        const virtualNote = is_virtual
          ? `<div style="background:#f0f4ff;border-radius:10px;padding:14px 16px;margin:12px 0;border-left:3px solid #6366f1">
              <p style="margin:0;font-size:14px;color:#4338ca"><strong>📹 Cita por videollamada</strong></p>
              <p style="margin:6px 0 0;font-size:13px;color:#4338ca">El enlace para unirse a la videollamada estará disponible al confirmar la solicitud.</p>
            </div>`
          : ''

        // ── Email al tutor ──
        if (profileEmail) {
          await resend().emails.send({
            from: 'VetPlatform <noreply@example.com>',
            to: profileEmail,
            subject: `${urg.emoji} Cita solicitada para ${pet.name}`,
            html: `<div style="font-family:Arial,sans-serif;max-width:500px;margin:0 auto">
              <div style="background:#3ba99c;padding:20px 28px;border-radius:12px 12px 0 0">
                <h2 style="color:#fff;margin:0">🐾 VetPlatform</h2>
              </div>
              <div style="background:#fff;padding:28px;border:1px solid #ebebeb;border-top:none;border-radius:0 0 12px 12px">
                <p>Hola <strong>${profileFullName}</strong>,</p>
                <p>Tu solicitud de cita para <strong>${pet.name}</strong> ha sido enviada a <strong>${recipientName}</strong>. Te avisaremos cuando confirme la solicitud.</p>
                <div style="background:#f9f9f9;border-radius:10px;padding:16px;margin:16px 0">
                  <p style="margin:0 0 6px"><strong>📅 Fecha:</strong> ${dateFormatted}</p>
                  <p style="margin:0 0 6px"><strong>🕐 Hora:</strong> ${timeFormatted}</p>
                  <p style="margin:0 0 6px"><strong>📋 Motivo:</strong> ${reason}</p>
                  <p style="margin:0"><strong>Modalidad:</strong> ${is_virtual ? '📹 Videollamada' : '🏥 Presencial'}</p>
                </div>
                ${urgencyBlock}
                ${virtualNote}
                <a href="${appUrl}/owner/dashboard" style="background:#3ba99c;color:#fff;padding:10px 24px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;margin-top:8px">
                  Ver mis citas
                </a>
              </div>
            </div>`,
          }).catch((err: unknown) => { console.error('[appointments/POST] owner email failed:', err) })
        }

        // ── Email al veterinario ──
        if (targetVetEmail) {
          await resend().emails.send({
            from: 'VetPlatform <noreply@example.com>',
            to: targetVetEmail,
            subject: `${urg.emoji} Nueva solicitud de cita — ${pet.name} (${urg.label})`,
            html: `<div style="font-family:Arial,sans-serif;max-width:500px;margin:0 auto">
              <div style="background:#3ba99c;padding:20px 28px;border-radius:12px 12px 0 0">
                <h2 style="color:#fff;margin:0">🐾 VetPlatform — Nueva cita pendiente</h2>
              </div>
              <div style="background:#fff;padding:28px;border:1px solid #ebebeb;border-top:none;border-radius:0 0 12px 12px">
                <p>Hola <strong>${recipientName}</strong>,</p>
                <p>El tutor de <strong>${pet.name}</strong> ha solicitado una cita que requiere tu confirmación.</p>
                ${urgencyBlock}
                <div style="background:#f9f9f9;border-radius:10px;padding:16px;margin:16px 0">
                  <p style="margin:0 0 6px"><strong>🐾 Mascota:</strong> ${pet.name}</p>
                  <p style="margin:0 0 6px"><strong>👤 Propietario:</strong> ${profileFullName}</p>
                  <p style="margin:0 0 6px"><strong>📅 Fecha:</strong> ${dateFormatted}</p>
                  <p style="margin:0 0 6px"><strong>🕐 Hora:</strong> ${timeFormatted}</p>
                  <p style="margin:0 0 6px"><strong>Modalidad:</strong> ${is_virtual ? '📹 Videollamada' : '🏥 Presencial'}</p>
                  <p style="margin:0"><strong>📋 Motivo / Síntomas:</strong><br>${reason}</p>
                </div>
                <a href="${appUrl}/vet/appointments" style="background:#3ba99c;color:#fff;padding:10px 24px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;margin-top:8px">
                  Gestionar citas
                </a>
              </div>
            </div>`,
          }).catch((err: unknown) => { console.error('[appointments/POST] vet email failed:', err) })
        }
      } catch (err) {
        console.error('[appointments/POST] Failed to send emails via Resend:', err)
      }
    } else {
      console.warn('[appointments/POST] Resend API key is missing, skipping email notifications.')
    }

    return NextResponse.json({ appointment: appt })
  } catch (err: any) {
    console.error('[appointments/POST] Unhandled error:', err)
    return NextResponse.json(
      { error: err?.message ?? 'Error interno del servidor' },
      { status: 500 }
    )
  }
}
