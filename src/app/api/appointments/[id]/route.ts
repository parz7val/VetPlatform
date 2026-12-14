import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { resend } from '@/lib/email'
import { getRoomNameFor } from '@/lib/video-provider'
import { TERMINAL_APPOINTMENT_STATUSES } from '@/types'
import { insertNotification } from '@/lib/notifications/insert'
import { NOTIFICATION_TYPES } from '@/lib/notifications/constants'
import { publishAppointmentConfirmed } from '@/lib/pubsub/appointmentPublisher'
import { formatDate } from '@/lib/utils/date'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()

    const { data: profile } = await admin
      .from('profiles')
      .select('id, role, full_name, email')
      .eq('user_id', user.id)
      .maybeSingle()

    if (!profile) {
      return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })
    }

    const { status, notes, cancellation_reason } = await req.json().catch(() => ({}))
    const { data: appt } = await admin.from('appointments')
      .select('*, pets(name), profiles!appointments_owner_id_fkey(full_name, email)')
      .eq('id', id).single()

    if (!appt) return NextResponse.json({ error: 'Cita no encontrada' }, { status: 404 })

    type ApptRow = typeof appt & {
      profiles: { full_name: string; email: string } | null
      pets:     { name: string } | null
    }
    const row = appt as ApptRow

    let vetName = 'tu veterinario'
    if (appt.vet_id) {
      const { data: vp } = await admin.from('profiles').select('full_name').eq('id', appt.vet_id).maybeSingle()
      if (vp?.full_name) vetName = `Dr. ${vp.full_name}`
    }

    const isOwner = appt.owner_id === profile.id || appt.owner_id === user.id
    const isVet = appt.vet_id === profile.id || appt.vet_id === user.id
    const isSuper = profile.role === 'superadmin'

    if (!isOwner && !isVet && !isSuper) {
      return NextResponse.json({ error: 'Cita no encontrada o sin permisos' }, { status: 403 })
    }

    const isStatusChanged = status !== undefined && status !== appt.status;
    const finalStatus = isStatusChanged ? status : appt.status;
    const isNotesChanged = notes !== undefined && notes !== appt.notes;
    const isCancelReasonChanged = cancellation_reason !== undefined && cancellation_reason !== appt.cancellation_reason;

    // Terminal states must be sticky: once an appointment is cancelled/
    // completed/expired, no non-superadmin caller may flip it to a different
    // status. Without this, a stale client (e.g. a vet's SSR snapshot from
    // before the owner cancelled mid-consultation) could silently overwrite
    // an authoritative terminal state — see the "Guardar y finalizar" flow
    // in ConsultationWorkspaceClient.tsx. Superadmin keeps today's
    // unrestricted behavior as an explicit admin repair path.
    if (!isSuper && TERMINAL_APPOINTMENT_STATUSES.includes(appt.status) && isStatusChanged) {
      return NextResponse.json({ error: 'La cita ya está en un estado terminal y no puede modificarse.' }, { status: 409 })
    }

    // C-2 Exploit Prevention: Matriz estricta de transición de estados por rol
    if (!isSuper) {
      if (isOwner) {
        if (isStatusChanged && finalStatus === 'cancelled') {
          const { cancelAppointment } = await import('@/services/appointments.service')
          const cancelRes = await cancelAppointment(id, cancellation_reason)
          if (!cancelRes.success) {
            return NextResponse.json({ error: cancelRes.error || 'Error al cancelar la cita' }, { status: 400 })
          }
          return NextResponse.json({ ok: true, cancelled: true })
        } else {
          return NextResponse.json(
            { error: 'Los tutores solo pueden cancelar citas; no tienen permisos para cambiar la cita a este estado o editar otros campos' },
            { status: 403 }
          )
        }
      }

      if (isVet) {
        if (isStatusChanged) {
          const allowedVetTransitions: Record<string, string[]> = {
            pending: ['confirmed', 'cancelled', 'completed'],
            confirmed: ['completed', 'cancelled'],
          }
          const allowed = allowedVetTransitions[appt.status] || []
          if (!allowed.includes(finalStatus)) {
            return NextResponse.json(
              { error: `Transición de ${appt.status} a ${finalStatus} no permitida para el profesional` },
              { status: 403 }
            )
          }
        }
      }
    }

    // Idempotent re-request: skip write if neither status nor notes/reasons have changed
    if (!isStatusChanged && !isNotesChanged && !isCancelReasonChanged) {
      return NextResponse.json({ ok: true })
    }

    const { error, count } = await admin.from('appointments').update({
      ...(isStatusChanged ? { status: finalStatus } : {}),
      notes:               notes ?? appt.notes,
      cancellation_reason: cancellation_reason ?? appt.cancellation_reason,
      updated_at:          new Date().toISOString(),
    }).eq('id', id).eq('status', appt.status)

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })
    if (count === 0) return NextResponse.json({ error: 'Conflicto de concurrencia: el estado de la cita fue modificado por otra transacción. Actualice e intente nuevamente.' }, { status: 409 })

    if (!isStatusChanged) {
      return NextResponse.json({ ok: true })
    }

    const owner = row.profiles
    const pet   = row.pets
    const petName = pet?.name ?? 'tu mascota'
    const dateStr = formatDate(appt.appointment_date, { customOptions: { weekday: 'long', day: 'numeric', month: 'long' } })
    const timeStr = (appt.appointment_time || '').slice(0, 5)

    // Inyectar notificación in-app inmediata para el tutor
    if (owner?.id) {
      if (finalStatus === 'confirmed') {
        await insertNotification(admin, {
          recipient_id: owner.id,
          sender_id: profile.id,
          type: NOTIFICATION_TYPES.APPOINTMENT_CONFIRMED,
          title: 'Cita Confirmada',
          body: `Tu cita para ${petName} el ${dateStr} a las ${timeStr} ha sido confirmada.`,
          action_url: `/owner/appointments/${id}`,
          metadata: {
            appointment_id: id,
            pet_id: appt.pet_id,
            pet_name: petName,
            vet_name: vetName,
            appointment_date: appt.appointment_date,
            appointment_time: appt.appointment_time,
            is_virtual: Boolean(appt.is_virtual),
          }
        })

        await publishAppointmentConfirmed({
          ownerId: owner.id,
          appointmentId: id,
          petName,
          vetName,
          appointmentDate: appt.appointment_date,
          appointmentTime: appt.appointment_time,
          isVirtual: Boolean(appt.is_virtual),
        })
      } else if (finalStatus === 'cancelled') {
        await insertNotification(admin, {
          recipient_id: owner.id,
          sender_id: profile.id,
          type: NOTIFICATION_TYPES.APPOINTMENT_CANCELLED,
          title: 'Cita Cancelada',
          body: `Tu cita para ${petName} el ${dateStr} ha sido cancelada.${cancellation_reason ? ` Motivo: ${cancellation_reason}` : ''}`,
          action_url: `/owner/appointments/${id}`,
          metadata: { appointment_id: id, pet_id: appt.pet_id, pet_name: petName }
        })
      }
    }

    if (process.env.RESEND_API_KEY) {
      try {
        const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://example.com'
        const isVirtual = Boolean(appt.is_virtual)
        const room = getRoomNameFor(id)
        const joinUrl = `${appUrl}/owner/appointments/${id}`

        const virtualBlock = isVirtual && finalStatus === 'confirmed'
          ? `<div style="background:#f0f4ff;border-radius:10px;padding:16px;margin:16px 0;border-left:3px solid #6366f1">
              <p style="margin:0 0 6px;font-size:14px;color:#4338ca"><strong>📹 Enlace de videollamada</strong></p>
              <p style="margin:0 0 10px;font-size:13px;color:#4338ca">Únete a la consulta virtual en el horario indicado:</p>
              <a href="${joinUrl}" style="background:#6366f1;color:#fff;padding:10px 20px;border-radius:8px;text-decoration:none;font-weight:bold;font-size:13px;display:inline-block">
                Unirse a la videollamada
              </a>
              <p style="margin:10px 0 0;font-size:11px;color:#6366f1">Sala: ${room}</p>
            </div>`
          : ''

        const templates: Record<string, { subject: string; body: string; icon: string }> = {
          confirmed: {
            icon: isVirtual ? '📹' : '✅',
            subject: `${isVirtual ? 'Videollamada' : 'Cita'} confirmada para ${pet?.name}`,
            body: `Tu ${isVirtual ? 'consulta virtual' : 'cita'} del <strong>${dateStr} a las ${timeStr}</strong> ha sido <strong style="color:#16a34a">confirmada</strong> por ${vetName}.${notes ? `<br><br><em>Nota del veterinario: ${notes}</em>` : ''}`,
          },
          cancelled: {
            icon: '❌', subject: `Cita cancelada para ${pet?.name}`,
            body: `Lamentablemente tu cita del <strong>${dateStr} a las ${timeStr}</strong> ha sido <strong style="color:#dc2626">cancelada</strong>.${cancellation_reason ? `<br><br><em>Motivo: ${cancellation_reason}</em>` : ''}`,
          },
          completed: {
            icon: '✓', subject: `Consulta completada · ${pet?.name}`,
            body: `La consulta del <strong>${dateStr} a las ${timeStr}</strong> ha sido marcada como completada. Gracias por confiar en ${vetName}.`,
          },
        }

        const tpl = templates[finalStatus]
        if (tpl && owner?.email) {
          const { error: resendError } = await resend().emails.send({
            from: 'VetPlatform <noreply@example.com>',
            to: owner.email,
            subject: `${tpl.icon} ${tpl.subject}`,
            html: `<div style="font-family:Arial,sans-serif;max-width:500px;margin:0 auto">
              <div style="background:#3ba99c;padding:20px 28px;border-radius:12px 12px 0 0">
                <h2 style="color:#fff;margin:0">🐾 VetPlatform</h2>
              </div>
              <div style="background:#fff;padding:28px;border:1px solid #ebebeb;border-top:none;border-radius:0 0 12px 12px">
                <p>Hola <strong>${owner.full_name}</strong>,</p>
                <p>${tpl.body}</p>
                ${virtualBlock}
                <a href="${appUrl}/owner/dashboard" style="background:#3ba99c;color:#fff;padding:10px 24px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;margin-top:12px">
                  Ver mis citas
                </a>
              </div>
            </div>`,
          })
          
          if (resendError) {
            console.error('[appointments/PATCH] email failed:', resendError)
          }
        }
      } catch (err) {
        console.error('[appointments/PATCH] Failed to send emails via Resend:', err)
      }
    } else {
      console.warn('[appointments/PATCH] Resend API key is missing, skipping email notifications.')
    }

    return NextResponse.json({ ok: true })
  } catch (err: any) {
    console.error('[appointments/PATCH] Unhandled error:', err)
    return NextResponse.json(
      { error: err?.message ?? 'Error interno del servidor' },
      { status: 500 }
    )
  }
}
