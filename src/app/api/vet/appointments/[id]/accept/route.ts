import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendNewMessageToOwnerEmail } from '@/lib/email'
import { SYSTEM_MESSAGE_PREFIX } from '@/lib/conversations/system-messages'
import { getVideoCallUrlFor } from '@/lib/video-call'
import { revalidatePath } from 'next/cache'
import { publishAppointmentConfirmed } from '@/lib/pubsub/appointmentPublisher'
import { insertNotification } from '@/lib/notifications/insert'
import { NOTIFICATION_TYPES } from '@/lib/notifications/constants'
import { formatDate } from '@/lib/utils/date'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()

    const { data: profile } = await admin.from('profiles')
      .select('id, full_name, role').eq('user_id', user.id).single()
    if (!profile || !['veterinarian', 'superadmin'].includes(profile.role)) {
      return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
    }

    // Pre-fetch para BOLA check y Security Audit
    const { data: apptCheck } = await admin.from('appointments').select('vet_id').eq('id', id).maybeSingle()
    if (!apptCheck) {
      return NextResponse.json({ error: 'Cita no encontrada' }, { status: 404 })
    }
    if (profile.role !== 'superadmin' && apptCheck.vet_id && apptCheck.vet_id !== profile.id && apptCheck.vet_id !== user.id) {
      console.error(`[SECURITY AUDIT] BOLA attempt: Vet ${profile.id} intentó aceptar la cita ${id} asignada a ${apptCheck.vet_id}`);
      return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
    }

    const { data: appt } = await admin.from('appointments')
      .select('*, pets(name, species), profiles!appointments_owner_id_fkey(id, full_name, email, user_id)')
      .eq('id', id)
      .single()

    if (!appt) return NextResponse.json({ error: 'Cita no encontrada' }, { status: 404 })
    if (appt.status !== 'pending') {
      return NextResponse.json({ error: 'La cita ya fue procesada' }, { status: 409 })
    }

    type ApptFull = typeof appt & {
      pets:     { name: string; species: string } | null
      profiles: { id: string; full_name: string; email: string; user_id: string } | null
    }
    const row = appt as ApptFull

    const pet    = row.pets
    const owner  = row.profiles

    if (!owner) return NextResponse.json({ error: 'Tutor no encontrado' }, { status: 404 })

    const appointmentDate = appt.appointment_date as string | null
    const appointmentTime = appt.appointment_time as string | null
    if (!appointmentDate || !appointmentTime) {
      return NextResponse.json({ error: 'Cita sin fecha/hora válida' }, { status: 422 })
    }

    // Parse the body to check for vet_id (Anti-IDOR: solo superadmin puede delegar a otro vet_id)
    const body = await req.json().catch(() => null)
    
    let chosenVetId = profile.id
    if (profile.role === 'superadmin') {
      if (body && typeof body.vet_id === 'string') {
        chosenVetId = body.vet_id
      } else if (appt.vet_id) {
        chosenVetId = appt.vet_id
      } else {
        return NextResponse.json({ error: 'El superadmin debe especificar un vet_id si la cita no tiene uno asignado' }, { status: 400 })
      }
    }

    // Get the assigned veterinarian's name and verify role
    let assignedVetName = profile.full_name ?? 'Veterinario'
    if (chosenVetId && chosenVetId !== profile.id) {
      const { data: chosenVet } = await admin
        .from('profiles')
        .select('full_name, role')
        .eq('id', chosenVetId)
        .maybeSingle()
      if (!chosenVet || chosenVet.role !== 'veterinarian') {
        return NextResponse.json({ error: 'El profesional seleccionado no es un veterinario válido' }, { status: 400 })
      }
      assignedVetName = chosenVet.full_name ?? 'Veterinario'
    }

    const isVirtual  = Boolean(appt.is_virtual)
    const videoUrl   = getVideoCallUrlFor(id)
    const appUrl     = process.env.NEXT_PUBLIC_APP_URL ?? 'https://example.com'

    const dateStr = formatDate(appointmentDate, 'full')
    const timeStr  = appointmentTime.slice(0, 5)
    const modality = (appt.modality as string | null) ?? 'presencial'

    const subject = `${pet?.name ?? 'Mascota'}/${owner.full_name ?? 'Tutor'}`

    const autoMessage = SYSTEM_MESSAGE_PREFIX + [
      `Hola ${owner.full_name ?? ''}, tu cita ha sido confirmada. ✅`,
      '',
      `📅 Fecha: ${dateStr}`,
      `⏰ Hora: ${timeStr}`,
      `🐾 Mascota: ${pet?.name ?? '—'}`,
      `👨‍⚕️ Veterinario: ${assignedVetName}`,
      `💬 Modalidad: ${modality}`,
      ...(appt.reason ? [`📋 Motivo: ${appt.reason as string}`] : []),
      '',
      isVirtual
        ? `📹 Videollamada disponible — toca el botón "Unirse" en la parte superior del chat.\nEnlace directo: ${videoUrl}`
        : `📍 La cita es presencial. Te esperamos en el consultorio.`,
      '',
      '— Sistema VetPlatform',
    ].join('\n')

    const { data: existingConv } = await admin
      .from('conversations')
      .select('id, metadata')
      .eq('owner_id', owner.id)
      .eq('vet_id', chosenVetId)
      .order('last_message_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    let conversation
    let isNew = false

    if (existingConv) {
      conversation = existingConv
      
      const currentMetadata = (existingConv.metadata && typeof existingConv.metadata === 'object') ? existingConv.metadata : {}
      const mergedMetadata = { ...currentMetadata, appointment_id: id }

      const { error: updateConvErr } = await admin.from('conversations').update({
        status: 'open',
        metadata: mergedMetadata,
      }).eq('id', conversation.id)

      if (updateConvErr) {
        return NextResponse.json({ error: 'Error al reactivar la conversación' }, { status: 500 })
      }
    } else {
      const { data: newConv, error: convErr } = await admin.from('conversations').insert({
        owner_id:  owner.id,
        vet_id:    chosenVetId,
        pet_id:    appt.pet_id ?? null,
        subject,
        metadata:  { appointment_id: id },
      }).select().single()

      if (convErr || !newConv) {
        return NextResponse.json({ error: 'Error al crear la conversación' }, { status: 500 })
      }
      conversation = newConv
      isNew = true
    }

    const { data: insertedMsg, error: msgErr } = await admin.from('conversation_messages').insert({
      conversation_id:   conversation.id,
      sender_profile_id: profile.id,
      sender_role:       profile.role,
      body:              autoMessage,
    }).select('id').single()
    if (msgErr) {
      // Rollback the conversation only if it was newly created
      if (isNew) {
        await admin.from('conversations').delete().eq('id', conversation.id)
      }
      return NextResponse.json({ error: 'Error al enviar el mensaje del sistema' }, { status: 500 })
    }

    // Confirm the appointment last — this is the commit point of the handshake.
    // If it fails or loses a race, roll back only the newly inserted message (and new conversation).
    const { data: updatedAppt, error: updateErr } = await admin.from('appointments')
      .update({ status: 'confirmed', vet_id: chosenVetId, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('status', 'pending')   // race-safe: only commit if still pending
      .select('id')
      .maybeSingle()
    if (updateErr || !updatedAppt) {
      if (insertedMsg?.id) {
        await admin.from('conversation_messages').delete().eq('id', insertedMsg.id)
      }
      if (isNew) {
        await admin.from('conversations').delete().eq('id', conversation.id)
      }
      if (!updateErr && !updatedAppt) {
        return NextResponse.json({ error: 'La cita ya fue procesada' }, { status: 409 })
      }
      return NextResponse.json({ error: 'Error al confirmar la cita' }, { status: 500 })
    }

    // Inyectar notificación in-app para el tutor (owner)
    if (owner && appt) {
      const petName = pet?.name ?? 'tu mascota'
      await insertNotification(admin, {
        recipient_id: owner.id,
        sender_id: profile.id, // Veterinario que acepta la cita
        type: NOTIFICATION_TYPES.APPOINTMENT_CONFIRMED,
        title: 'Cita Confirmada',
        body: `Tu cita para ${petName} el ${dateStr} a las ${timeStr} ha sido confirmada.`,
        action_url: `/owner/appointments/${id}`,
        metadata: {
          appointment_id: id,
          pet_id: appt.pet_id,
          pet_name: petName,
          vet_name: assignedVetName,
          appointment_date: appt.appointment_date ?? dateStr,
          appointment_time: appt.appointment_time ?? timeStr,
          is_virtual: Boolean(appt.is_virtual),
          conversation_id: conversation?.id,
        }
      })

      // Publicar evento Pub/Sub en Redis para actualización inmediata vía SSE (Área C)
      await publishAppointmentConfirmed({
        ownerId: owner.id,
        appointmentId: id,
        petName: pet?.name ?? 'tu mascota',
        vetName: assignedVetName ?? 'El veterinario',
        appointmentDate: appt.appointment_date ?? dateStr,
        appointmentTime: appt.appointment_time ?? timeStr,
        isVirtual: Boolean(appt.is_virtual),
        conversationId: conversation?.id,
      })
    }

    // Async Email notification (non-blocking)
    if (process.env.RESEND_API_KEY) {
      (async () => {
        try {
          if (owner.email) {
            await sendNewMessageToOwnerEmail({
              to:         owner.email,
              ownerName:  owner.full_name ?? 'Hola',
              clinicName: assignedVetName,
              subject,
              preview:    autoMessage.slice(0, 200),
              threadUrl:  `${appUrl}/owner/messages/${conversation.id}`,
            })
          }
        } catch (err) {
          console.error('[appointments/accept] async email failed:', err)
        }
      })();
    }

    revalidatePath('/owner/dashboard')
    revalidatePath('/owner/appointments')

    return NextResponse.json({ conversationId: conversation.id })
  } catch (err: any) {
    console.error('[appointments/accept] Unhandled error:', err)
    return NextResponse.json(
      { error: err?.message ?? 'Error interno del servidor' },
      { status: 500 }
    )
  }
}
