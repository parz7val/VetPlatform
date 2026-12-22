import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { insertNotification } from '@/lib/notifications/insert'
import { NOTIFICATION_TYPES } from '@/lib/notifications/constants'
import { publishAppointmentConfirmed } from '@/lib/pubsub/appointmentPublisher'
import { getLocalDateString, getLocalTimeString } from '@/lib/utils/time'

export const dynamic = 'force-dynamic'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const admin = createAdminClient()

  // Verificar que el usuario es un veterinario
  const { data: profile } = await admin
    .from('profiles')
    .select('id, role, full_name, avatar_url')
    .eq('user_id', user.id)
    .single()

  if (!profile || !['veterinarian'].includes(profile.role)) {
    return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
  }

  // Obtener la cita con datos del tutor y mascota
  const { data: appt, error: apptError } = await admin
    .from('appointments')
    .select('id, pet_id, owner_id, appointment_date, appointment_time, is_virtual, status, appointment_type, vet_id, pets(name)')
    .eq('id', id)
    .single()

  if (apptError || !appt) {
    return NextResponse.json({ error: 'Cita no encontrada' }, { status: 404 })
  }

  if (appt.appointment_type !== 'inmediata' && appt.appointment_type !== 'immediate') {
    return NextResponse.json({ error: 'Solo aplica para citas de tipo inmediata' }, { status: 400 })
  }

  // Si la cita ya está asignada a otro veterinario
  if (appt.vet_id && appt.vet_id !== profile.id && appt.vet_id !== user.id) {
    return NextResponse.json({ error: 'La cita ya fue tomada por otro profesional' }, { status: 409 })
  }

  // Si la cita ya está en un estado terminal
  if (['completed', 'cancelled', 'expired'].includes(appt.status)) {
    return NextResponse.json({ error: `La cita ya no está disponible (estado: ${appt.status})` }, { status: 409 })
  }

  const now = new Date()
  const nowIso = now.toISOString()

  // 1. Si está en pending, actualizar estado de la cita a 'confirmed' y asignar el veterinario (bloqueo atómico)
  if (appt.status === 'pending') {
    const { data: updatedAppt, error: updateErr } = await admin
      .from('appointments')
      .update({
        status: 'confirmed',
        vet_id: profile.id,
        updated_at: nowIso,
      })
      .eq('id', id)
      .eq('status', 'pending')
      .select('id')
      .maybeSingle()

    if (updateErr || !updatedAppt) {
      console.error('[accept-immediate] Error updating appointment or already claimed:', updateErr)
      return NextResponse.json({ error: 'La cita ya fue tomada por otro veterinario' }, { status: 409 })
    }
  } else if (appt.status !== 'confirmed') {
    return NextResponse.json({ error: `Estado de cita inválido para atención inmediata: ${appt.status}` }, { status: 409 })
  }

  // 2. Gestionar sesión de videollamada: asegurar que la sesión pase a active
  const { data: existingSession } = await admin
    .from('call_sessions')
    .select('id, status')
    .eq('appointment_id', id)
    .in('status', ['ringing', 'active'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (existingSession) {
    if (existingSession.status !== 'active') {
      await admin
        .from('call_sessions')
        .update({
          status: 'active',
          started_at: nowIso,
        })
        .eq('id', existingSession.id)
    }
  } else {
    await admin
      .from('call_sessions')
      .insert({
        appointment_id: id,
        status: 'active',
        started_at: nowIso,
        started_by_role: 'vet',
      })
  }

  // 3. Notificar al tutor que el vet aceptó la atención inmediata
  if (appt.owner_id) {
    const petName = (appt.pets as { name?: string } | null)?.name ?? 'tu mascota'
    const todayStr = appt.appointment_date || getLocalDateString(now, 'Europe/Madrid')
    const nowTime = appt.appointment_time || getLocalTimeString(now, 'Europe/Madrid')

    await insertNotification(admin, {
      recipient_id: appt.owner_id,
      sender_id: profile.id,
      type: NOTIFICATION_TYPES.VIDEO_CALL_RINGING,
      title: 'Veterinario listo en sala',
      body: `El Dr/a. ${profile.full_name ?? 'Veterinario'} ha aceptado atender a ${petName}. Únete a la videollamada ahora.`,
      action_url: `/owner/appointments/${id}`,
      metadata: {
        appointment_id: id,
        pet_id: appt.pet_id,
        pet_name: petName,
        vet_name: profile.full_name ?? 'Veterinario',
        vet_avatar: profile.avatar_url ?? null,
        appointment_date: todayStr,
        appointment_time: nowTime,
        is_virtual: true,
      },
    })

    // Publicar evento Pub/Sub en Redis para entrega inmediata (<10ms)
    await publishAppointmentConfirmed({
      ownerId: appt.owner_id,
      appointmentId: id,
      petName,
      vetName: profile.full_name ?? 'Veterinario',
      appointmentDate: todayStr,
      appointmentTime: nowTime,
      isVirtual: true,
    })
  }

  return NextResponse.json({ success: true, status: 'confirmed' })
}
