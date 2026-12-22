import { resend } from '@/lib/email'
import type { SupabaseClient } from '@supabase/supabase-js'
import { insertNotification } from '@/lib/notifications/insert'
import { NOTIFICATION_TYPES } from '@/lib/notifications/constants'
import { formatDate } from '@/lib/utils/date'
import { escapeHtml, sanitizeEmailHref } from '@/lib/security/url-safety'
import type { OutboxEventRecord } from '@/types/outbox'

export type OutboxEventHandler = (
  event: OutboxEventRecord,
  admin: SupabaseClient
) => Promise<void>

function getVetPrefix(gender?: unknown): string {
  if (gender === 'male') return 'Dr.'
  if (gender === 'female') return 'Dra.'
  return 'Dr/a.'
}

/**
 * Manejador del evento de creación de cita:
 * Envía emails transaccionales a tutor y veterinario e inserta notificaciones in-app.
 */
async function handleAppointmentCreated(event: OutboxEventRecord, admin: SupabaseClient): Promise<void> {
  const p = event.payload as Record<string, any>
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://example.com'

  const timeZone = p.vetTimeZone || 'Europe/Madrid'
  const dateLong = formatDate(p.appointmentDate, { preset: 'full', timeZone }) || 'la fecha acordada'
  const timeFormatted = String(p.appointmentTime || '').slice(0, 5) || 'hora a confirmar'
  const isVirtual = Boolean(p.isVirtual)

  // 1. Notificación in-app al veterinario
  if (p.vetId && p.ownerId) {
    await insertNotification(admin, {
      recipient_id: p.vetId,
      sender_id: p.ownerId,
      type: NOTIFICATION_TYPES.APPOINTMENT_REQUEST,
      title: 'Nueva solicitud de cita',
      body: `${p.ownerName || 'Un tutor'} ha solicitado una cita para ${p.petName || 'su mascota'} el ${dateLong} a las ${timeFormatted}.`,
      action_url: `/vet/appointments`,
      metadata: {
        appointment_id: p.appointmentId || event.aggregate_id,
        pet_id: p.petId,
        owner_id: p.ownerId,
      }
    })
  }

  // 2. Emails transaccionales con Resend (si está configurado)
  if (process.env.RESEND_API_KEY) {
    const safeOwnerName = escapeHtml(p.ownerName || 'Tutor')
    const safePetName = escapeHtml(p.petName || 'tu mascota')
    const safeVetName = escapeHtml(p.vetName || 'el veterinario')
    const safeVetDoctorName = escapeHtml(p.vetName || 'Doctor')
    const safeReason = escapeHtml(p.reason || 'Consulta')
    const safeReasonVet = escapeHtml(p.reason || 'Sin detalles')
    const safeDateLong = escapeHtml(dateLong)
    const safeTimeFormatted = escapeHtml(timeFormatted)
    const safeOwnerPortalHref = sanitizeEmailHref(`${appUrl}/owner/appointments`)
    const safeVetPortalHref = sanitizeEmailHref(`${appUrl}/vet/appointments`)
    const stripNewlines = (val: string) => val.replace(/[\r\n]+/g, ' ').trim()

    const virtualNote = isVirtual
      ? `<div style="background:#f0f4ff;border-radius:10px;padding:14px 16px;margin:12px 0;border-left:3px solid #6366f1">
          <p style="margin:0;font-size:14px;color:#4338ca"><strong>📹 Cita por videollamada</strong></p>
          <p style="margin:6px 0 0;font-size:13px;color:#4338ca">El enlace para unirse a la videollamada estará disponible al confirmar la solicitud.</p>
        </div>`
      : ''

    const sendErrors: string[] = []

    // Email al tutor
    if (p.ownerEmail) {
      const ownerRes = await resend().emails.send({
        from: 'VetPlatform <noreply@example.com>',
        to: p.ownerEmail,
        subject: stripNewlines(`Cita solicitada para ${p.petName || 'tu mascota'}`),
        html: `<div style="font-family:Arial,sans-serif;max-width:500px;margin:0 auto">
          <div style="background:#3ba99c;padding:20px 28px;border-radius:12px 12px 0 0">
            <h2 style="color:#fff;margin:0">🐾 VetPlatform</h2>
          </div>
          <div style="background:#fff;padding:28px;border:1px solid #ebebeb;border-top:none;border-radius:0 0 12px 12px">
            <p>Hola <strong>${safeOwnerName}</strong>,</p>
            <p>Tu solicitud de cita para <strong>${safePetName}</strong> ha sido enviada a <strong>${getVetPrefix(p.vetGender)} ${safeVetName}</strong>. Te avisaremos cuando confirme la solicitud.</p>
            <div style="background:#f9f9f9;border-radius:10px;padding:16px;margin:16px 0">
              <p style="margin:0 0 6px"><strong>📅 Fecha:</strong> ${safeDateLong}</p>
              <p style="margin:0 0 6px"><strong>🕐 Hora:</strong> ${safeTimeFormatted}</p>
              <p style="margin:0 0 6px"><strong>📋 Motivo:</strong> ${safeReason}</p>
              <p style="margin:0"><strong>Modalidad:</strong> ${isVirtual ? '📹 Videollamada' : '🏥 Presencial'}</p>
            </div>
            ${virtualNote}
            <a href="${safeOwnerPortalHref}" style="background:#3ba99c;color:#fff;padding:10px 24px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;margin-top:8px">
              Ver mis citas
            </a>
          </div>
        </div>`,
      })
      if (ownerRes?.error) {
        const msg = typeof ownerRes.error === 'object' && 'message' in ownerRes.error
          ? String(ownerRes.error.message)
          : String(ownerRes.error)
        sendErrors.push(`ownerEmail: ${msg}`)
      }
    }

    // Email al veterinario
    if (p.vetEmail) {
      const vetRes = await resend().emails.send({
        from: 'VetPlatform <noreply@example.com>',
        to: p.vetEmail,
        subject: stripNewlines(`Nueva solicitud de cita — ${p.petName || 'Paciente'}`),
        html: `<div style="font-family:Arial,sans-serif;max-width:500px;margin:0 auto">
          <div style="background:#3ba99c;padding:20px 28px;border-radius:12px 12px 0 0">
            <h2 style="color:#fff;margin:0">🐾 VetPlatform — Nueva cita pendiente</h2>
          </div>
          <div style="background:#fff;padding:28px;border:1px solid #ebebeb;border-top:none;border-radius:0 0 12px 12px">
            <p>Hola <strong>${safeVetDoctorName}</strong>,</p>
            <p>El tutor de <strong>${escapeHtml(p.petName || 'la mascota')}</strong> ha solicitado una cita que requiere tu confirmación.</p>
            <div style="background:#f9f9f9;border-radius:10px;padding:16px;margin:16px 0">
              <p style="margin:0 0 6px"><strong>🐾 Mascota:</strong> ${escapeHtml(p.petName || '—')}</p>
              <p style="margin:0 0 6px"><strong>👤 Propietario:</strong> ${escapeHtml(p.ownerName || '—')}</p>
              <p style="margin:0 0 6px"><strong>📅 Fecha:</strong> ${safeDateLong}</p>
              <p style="margin:0 0 6px"><strong>🕐 Hora:</strong> ${safeTimeFormatted}</p>
              <p style="margin:0 0 6px"><strong>Modalidad:</strong> ${isVirtual ? '📹 Videollamada' : '🏥 Presencial'}</p>
              <p style="margin:0"><strong>📋 Motivo / Síntomas:</strong><br>${safeReasonVet}</p>
            </div>
            <a href="${safeVetPortalHref}" style="background:#3ba99c;color:#fff;padding:10px 24px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;margin-top:8px">
              Gestionar citas
            </a>
          </div>
        </div>`,
      })
      if (vetRes?.error) {
        const msg = typeof vetRes.error === 'object' && 'message' in vetRes.error
          ? String(vetRes.error.message)
          : String(vetRes.error)
        sendErrors.push(`vetEmail: ${msg}`)
      }
    }

    if (sendErrors.length > 0) {
      throw new Error(`Error enviando emails de outbox (${sendErrors.join('; ')})`)
    }
  }
}

/**
 * Manejador del evento de cancelación de cita
 */
async function handleAppointmentCancelled(event: OutboxEventRecord, admin: SupabaseClient): Promise<void> {
  const p = event.payload as Record<string, any>
  
  // Soporte para notificación bivalente
  const recipients: string[] = []
  
  if (p.targetProfileId) {
    recipients.push(p.targetProfileId)
  } else {
    if (p.vetId && p.cancelledBy !== 'vet') recipients.push(p.vetId)
    if (p.ownerId && p.cancelledBy !== 'owner') recipients.push(p.ownerId)
  }

  const notifications = recipients.map(recipientId => {
    // Enrutamiento correcto de URL basado en el destinatario real
    const actionUrl = recipientId === p.vetId ? '/vet/appointments' : '/owner/appointments'
    
    return insertNotification(admin, {
      recipient_id: recipientId,
      sender_id: p.cancelledById || null,
      type: NOTIFICATION_TYPES.APPOINTMENT_CANCELLED,
      title: 'Cita cancelada',
      body: `La cita programada para ${p.petName || 'la mascota'} ha sido cancelada. Motivo: ${p.reason || 'No especificado'}.`,
      action_url: actionUrl,
      metadata: {
        appointment_id: p.appointmentId || event.aggregate_id,
        cancelled_by: p.cancelledBy,
      }
    })
  })

  await Promise.all(notifications)
}

export const OUTBOX_HANDLERS: Record<string, OutboxEventHandler> = {
  'appointment.created': handleAppointmentCreated,
  'appointment.cancelled': handleAppointmentCancelled,
}
