import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: appointmentId } = await params
    const body = await req.json().catch(() => ({}))
    const { role } = body

    if (!['owner', 'vet', 'observer'].includes(role)) {
      return NextResponse.json({ error: 'Rol inválido' }, { status: 400 })
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()

    const { data: profile } = await admin
      .from('profiles')
      .select('id, role, full_name')
      .eq('user_id', user.id)
      .single()

    if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

    let query = admin
      .from('appointments')
      .select('*, pets!inner(name)')
      .eq('id', appointmentId)

    if (profile.role !== 'superadmin') {
      const pid = profile.id
      const uid = user.id
      query = query.or(`owner_id.eq.${pid},vet_id.eq.${pid},owner_id.eq.${uid},vet_id.eq.${uid}`)
    }

    const { data: appt, error: apptError } = await query.single()

    if (apptError || !appt) {
      return NextResponse.json({ error: 'Cita no encontrada o sin acceso' }, { status: 404 })
    }

    const isOwner = appt.owner_id === profile.id || appt.owner_id === user.id
    const isVet = appt.vet_id === profile.id || appt.vet_id === user.id
    const isSuper = profile.role === 'superadmin'

    let hasRoleAccess = false
    if (role === 'owner' && isOwner) hasRoleAccess = true
    if (role === 'vet' && isVet) hasRoleAccess = true
    if (role === 'observer' && isSuper) hasRoleAccess = true

    if (!hasRoleAccess) {
      return NextResponse.json({ error: 'El rol no coincide con tu identidad en esta cita' }, { status: 403 })
    }

    if (role === 'observer') {
      return NextResponse.json({ ok: true, observer: true })
    }

    const verifiedRole = role

    // Guardar persistencia de asistencia de forma secuencial (await) en el hilo principal
    // Desacoplado: Escribir a telehealth_sessions para evitar contención de locks exclusivos en appointments.
    try {
      const updatePayload: Record<string, boolean> = {}
      let columnToFilter = ''

      if (verifiedRole === 'vet') {
        updatePayload.vet_joined = true
        columnToFilter = 'vet_joined'
      } else if (verifiedRole === 'owner') {
        updatePayload.owner_joined = true
        columnToFilter = 'owner_joined'
      }

      // Solo registrar telemetría de presencia — la transición ringing→active
      // es responsabilidad exclusiva de call/accept para evitar race conditions.
      if (columnToFilter) {
        const nowIso = new Date().toISOString()
        const presenceUpdate: Record<string, any> = {
          appointment_id: appointmentId,
          is_virtual: true,
          modality: 'videollamada',
          updated_at: nowIso,
        }

        if (verifiedRole === 'vet') {
          presenceUpdate.vet_joined = true
          presenceUpdate.vet_joined_at = nowIso
        } else if (verifiedRole === 'owner') {
          presenceUpdate.owner_joined = true
          presenceUpdate.owner_joined_at = nowIso
        }

        const { error } = await admin
          .from('telehealth_sessions')
          .upsert(presenceUpdate, { onConflict: 'appointment_id' })
          .select()

        if (error) {
          console.error(`[video-presence telemetry error] Failed to update telehealth_sessions for appointment ${appointmentId}:`, error)
          if (error.code === '23503') {
            throw new Error(`Violación de clave foránea al actualizar presencia en telemedicina (23503)`)
          }
          // Fallback de contingencia a appointments directo si falla
          await admin
            .from('appointments')
            .update(updatePayload)
            .eq('id', appointmentId)
            .eq(columnToFilter, false)
        } else {
          console.log(`[video-presence telemetry success] Tracked ${verifiedRole} join in telehealth_sessions for appointment ${appointmentId}.`)
        }
      }
    } catch (err) {
      console.error(`[video-presence telemetry fatal error] Unhandled error during telemetry write for appointment ${appointmentId}:`, err)
    }

    // Buscar conversación vinculada
    let conversationQuery = admin
      .from('conversations')
      .select('id')
      .eq('owner_id', appt.owner_id)

    if (appt.vet_id) {
      conversationQuery = conversationQuery.eq('vet_id', appt.vet_id)
    }

    const { data: conv } = await conversationQuery.limit(1).maybeSingle()

    const conversationId = conv?.id
    const petName = appt.pets?.name ?? 'tu mascota'

    // Determinar emisor y receptor según el rol que se une con deduplicación de 60s
    const recentCutoff = new Date(Date.now() - 60 * 1000).toISOString()

    if (verifiedRole === 'owner') {
      const recipientId = appt.vet_id
      const bodyMsg = `El tutor de ${petName} te está esperando en la sala de videollamada.`
      const actionUrl = conversationId ? `/vet/messages/${conversationId}` : `/vet/appointments`

      if (recipientId) {
        const { data: recentNotif } = await admin
          .from('notifications')
          .select('id')
          .eq('recipient_id', recipientId)
          .in('type', ['video_call_waiting', 'video_call_ringing'])
          .gte('created_at', recentCutoff)
          .limit(1)
          .maybeSingle()

        if (!recentNotif) {
          const { error: notifError } = await admin.from('notifications').insert({
            recipient_id: recipientId,
            sender_id: appt.owner_id,
            type: 'video_call_waiting',
            title: 'Paciente listo en sala',
            body: bodyMsg,
            action_url: actionUrl,
            metadata: { appointment_id: appointmentId, role: 'owner' }
          })
          
          if (notifError) {
            console.error('[video-presence] Error sending notification to vet:', notifError)
            if (notifError.code === '23503') {
              return NextResponse.json({ error: 'Referencia inválida al enviar notificación al veterinario' }, { status: 409 })
            }
          }
        }
      }
    } else {
      const vetName = profile.full_name ?? 'El veterinario'
      const bodyMsg = `${vetName} te está esperando en la sala de videollamada de ${petName}.`
      const actionUrl = conversationId ? `/owner/messages/${conversationId}` : `/owner/appointments/${appointmentId}`

      const { data: recentNotif } = await admin
        .from('notifications')
        .select('id')
        .eq('recipient_id', appt.owner_id)
        .in('type', ['video_call_waiting', 'video_call_ringing'])
        .gte('created_at', recentCutoff)
        .limit(1)
        .maybeSingle()

      if (!recentNotif) {
        const { error: notifError } = await admin.from('notifications').insert({
          recipient_id: appt.owner_id,
          sender_id: profile.id,
          type: 'video_call_waiting',
          title: 'Veterinario en sala',
          body: bodyMsg,
          action_url: actionUrl,
          metadata: { appointment_id: appointmentId, role: 'vet' }
        })

        if (notifError) {
          console.error('[video-presence] Error sending notification to owner:', notifError)
          if (notifError.code === '23503') {
            return NextResponse.json({ error: 'Referencia inválida al enviar notificación al tutor' }, { status: 409 })
          }
        }
      }
    }

    return NextResponse.json({ ok: true })
  } catch (err: any) {
    if (err.code === '23503' || err.message?.includes('23503')) {
      return NextResponse.json({ error: 'No se puede completar la operación debido a una referencia inválida (23503)' }, { status: 409 })
    }
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
