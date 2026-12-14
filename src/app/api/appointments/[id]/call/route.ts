import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isCallRateLimited } from '@/lib/cache/callRateLimiter'
import { redis } from '@/lib/redis'

/**
 * GET /api/appointments/[id]/call
 * Obtiene el estado actual de la sesión de llamada y la duración configurada del servicio.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: appointmentId } = await params

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()

    // Ejecutar consultas independientes en paralelo para eliminar la cascada secuencial
    const [profileRes, apptRes, sessionRes, servicesRes] = await Promise.all([
      admin
        .from('profiles')
        .select('id, role')
        .eq('user_id', user.id)
        .single(),
      admin
        .from('appointments')
        .select('id, owner_id, vet_id, duration, is_virtual, modality, status')
        .eq('id', appointmentId)
        .single(),
      admin
        .from('call_sessions')
        .select('id, status, started_at, created_at')
        .eq('appointment_id', appointmentId)
        .in('status', ['ringing', 'active'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      admin
        .from('appointment_services')
        .select('medical_services(duration_minutes)')
        .eq('appointment_id', appointmentId),
    ])

    const profile = profileRes.data
    if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

    const appt = apptRes.data
    if (!appt) return NextResponse.json({ error: 'Cita no encontrada' }, { status: 404 })

    const isOwner = appt.owner_id === profile.id || appt.owner_id === user.id
    const isVet   = appt.vet_id   === profile.id || appt.vet_id   === user.id
    if (!isOwner && !isVet) {
      return NextResponse.json({ error: 'Sin permisos para esta cita' }, { status: 403 })
    }

    const isVirtual = appt.is_virtual === true || appt.modality === 'virtual'
    if (!isVirtual) {
      return NextResponse.json({ error: 'La cita no admite videollamada' }, { status: 400 })
    }

    if (['cancelled', 'completed', 'expired'].includes(appt.status)) {
      return NextResponse.json({ error: `La cita está en estado ${appt.status}` }, { status: 400 })
    }

    const session = sessionRes.data
    let activeSession = null
    if (session) {
      const now = Date.now()
      const createdAtMs = new Date(session.created_at).getTime()
      const ageMs = now - createdAtMs
      const isRingingStale = session.status === 'ringing' && ageMs > 3 * 60 * 1000
      const isActiveStale  = session.status === 'active'  && ageMs > 3 * 3600 * 1000

      if (isRingingStale || isActiveStale) {
        await admin
          .from('call_sessions')
          .update({
            status: 'ended',
            ended_at: new Date().toISOString(),
            rejection_reason: 'Expirada automáticamente por inactividad',
          })
          .eq('id', session.id)
      } else {
        activeSession = session
      }
    }

    const services = servicesRes.data

    let serviceDurationMinutes = appt.duration || 30
    if (services && services.length > 0) {
      const sumMinutes = services.reduce((acc: number, s: any) => acc + (s.medical_services?.duration_minutes || 0), 0)
      if (sumMinutes > 0) serviceDurationMinutes = sumMinutes
    }

    return NextResponse.json({
      sessionId: activeSession?.id ?? null,
      sessionStatus: activeSession?.status ?? 'idle',
      startedAt: activeSession?.started_at ?? null,
      serviceDurationMinutes,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error interno'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

/**
 * POST /api/appointments/[id]/call
 *
 * Payload: { action: 'ring' | 'accept' | 'reject' | 'end', role: 'vet' | 'owner', rejection_reason?: string }
 *
 * Máquina de estados:
 *   pending/confirmed → ring (owner o vet inicia)
 *   ringing  → accept  (vet acepta)
 *   ringing  → reject  (vet rechaza)
 *   active   → end     (cualquiera cuelga)
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: appointmentId } = await params

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()

    // Resolver perfil del usuario autenticado y cita en paralelo
    const [profileRes, apptRes] = await Promise.all([
      admin
        .from('profiles')
        .select('id, role, full_name, avatar_url')
        .eq('user_id', user.id)
        .single(),
      admin
        .from('appointments')
        .select('id, owner_id, vet_id, status, modality, is_virtual, duration, appointment_date, appointment_time, appointment_type, reason, pets(name)')
        .eq('id', appointmentId)
        .single(),
    ])

    const profile = profileRes.data
    if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

    const appt = apptRes.data
    if (!appt) return NextResponse.json({ error: 'Cita no encontrada' }, { status: 404 })

    // Validar que el usuario sea participante de la cita
    const isOwner = appt.owner_id === profile.id || appt.owner_id === user.id
    const isVet   = appt.vet_id   === profile.id || appt.vet_id   === user.id
    if (!isOwner && !isVet) {
      return NextResponse.json({ error: 'Sin permisos para esta cita' }, { status: 403 })
    }

    // Validar modalidad
    const isVirtual = appt.is_virtual === true || appt.modality === 'virtual'
    if (!isVirtual) {
      return NextResponse.json({ error: 'La cita no admite videollamada' }, { status: 400 })
    }

    // Leer body
    const body = await req.json().catch(() => ({})) as {
      action: 'ring' | 'accept' | 'reject' | 'end'
      role: 'vet' | 'owner'
      rejection_reason?: string
    }
    const { action, role, rejection_reason } = body

    if (!['ring', 'accept', 'reject', 'end'].includes(action)) {
      return NextResponse.json({ error: 'Acción inválida' }, { status: 400 })
    }
    if (!['vet', 'owner'].includes(role)) {
      return NextResponse.json({ error: 'Rol inválido' }, { status: 400 })
    }

    if (['cancelled', 'completed', 'expired'].includes(appt.status) && action !== 'end') {
      return NextResponse.json({ error: `La cita está en estado ${appt.status} y no admite esta acción` }, { status: 400 })
    }

    // C-1 Anti-Spoofing: el rol debe coincidir estrictamente con la identidad del usuario en esta cita
    const verifiedRole: 'vet' | 'owner' | null = isVet ? 'vet' : isOwner ? 'owner' : null
    if (!verifiedRole || role !== verifiedRole) {
      return NextResponse.json(
        { error: 'El rol especificado no coincide con tu identidad en esta cita' },
        { status: 403 }
      )
    }

    if (action === 'accept' && verifiedRole !== 'vet') {
      return NextResponse.json({ error: 'Solo el veterinario asignado puede aceptar la llamada' }, { status: 403 })
    }

    // Buscar sesión de llamada activa (ringing o active) para esta cita
    const { data: existingSessionRow } = await admin
      .from('call_sessions')
      .select('id, status, started_at, created_at')
      .eq('appointment_id', appointmentId)
      .in('status', ['ringing', 'active'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    let existingSession = null
    if (existingSessionRow) {
      const now = Date.now()
      const createdAtMs = new Date(existingSessionRow.created_at).getTime()
      const ageMs = now - createdAtMs
      const isRingingStale = existingSessionRow.status === 'ringing' && ageMs > 3 * 60 * 1000
      const isActiveStale  = existingSessionRow.status === 'active'  && ageMs > 3 * 3600 * 1000

      if (isRingingStale || isActiveStale) {
        await admin
          .from('call_sessions')
          .update({
            status: 'ended',
            ended_at: new Date().toISOString(),
            rejection_reason: 'Sesión previa expirada',
          })
          .eq('id', existingSessionRow.id)
      } else {
        existingSession = existingSessionRow
      }
    }

    const petName = (appt.pets as any)?.name ?? 'la mascota'

    // ─────────────────────────────────────────────────────────────────────────
    // ACCIÓN: ring — el tutor/vet inicia la llamada
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'ring') {
      const limited = await isCallRateLimited(appointmentId, profile.id)
      if (limited) {
        return NextResponse.json(
          { error: 'Demasiadas solicitudes de llamada. Espera un momento antes de intentar de nuevo.' },
          { status: 429 }
        )
      }

      // Verificar disponibilidad del veterinario únicamente si es una consulta inmediata/urgente no programada.
      // Si la cita ya fue confirmada previamente (agenda programada), se permite ingresar sin bloquear por el toggle general.
      if (role === 'owner' && appt.vet_id && (appt.appointment_type === 'inmediata' || appt.appointment_type === 'immediate') && appt.status !== 'confirmed') {
        const { data: vetProfile } = await admin
          .from('profiles')
          .select('is_available')
          .eq('id', appt.vet_id)
          .single()
        
        if (!vetProfile?.is_available) {
          // Enviar notificación de rechazo al tutor
          void admin.from('notifications').insert({
            recipient_id: profile.id, // El tutor
            sender_id: appt.vet_id,
            type: 'video_call_rejected',
            title: 'Veterinario No Disponible',
            body: 'El veterinario no se encuentra disponible para llamadas inmediatas en este momento.',
            metadata: { appointment_id: appointmentId, reason: 'not_available' }
          }).then(({ error: e }) => { if (e) console.error('[call/ring] notif error:', e) })

          return NextResponse.json(
            { error: 'El veterinario no está disponible para videollamadas inmediatas en este momento.' },
            { status: 403 }
          )
        }
      }

      // Idempotente: si ya hay una sesión ringing, reutilizar
      if (existingSession?.status === 'ringing') {
        return NextResponse.json({ sessionId: existingSession.id, alreadyRinging: true })
      }
      if (existingSession?.status === 'active') {
        return NextResponse.json({ sessionId: existingSession.id, alreadyActive: true })
      }

      const { data: session, error: insertErr } = await admin
        .from('call_sessions')
        .insert({
          appointment_id:  appointmentId,
          status:          'ringing',
          started_by_role: role,
        })
        .select()
        .single()

      if (insertErr || !session) {
        return NextResponse.json({ error: 'Error al crear sesión de llamada' }, { status: 500 })
      }

      // Notificar al otro participante
      const recipientId = role === 'owner' ? appt.vet_id : appt.owner_id
      const title = role === 'owner' ? 'Paciente listo en sala' : 'Veterinario iniciando llamada'
      const body_msg = role === 'owner'
        ? `El tutor de ${petName} está esperando en la sala virtual.`
        : `Tu veterinario está listo para la consulta virtual de ${petName}.`
      const actionUrl = role === 'owner'
        ? `/vet/appointments/${appointmentId}`
        : `/owner/appointments/${appointmentId}`

      if (recipientId) {
        const recentCutoff = new Date(Date.now() - 30 * 1000).toISOString()
        const { data: recentNotif } = await admin
          .from('notifications')
          .select('id')
          .eq('recipient_id', recipientId)
          .in('type', ['video_call_ringing', 'video_call_waiting'])
          .gte('created_at', recentCutoff)
          .contains('metadata', { appointment_id: appointmentId })
          .limit(1)
          .maybeSingle()

        if (!recentNotif) {
          void admin.from('notifications').insert({
            recipient_id: recipientId,
            sender_id:    profile.id,
            type:         'video_call_ringing',
            title,
            body:         body_msg,
            action_url:   actionUrl,
            metadata:     {
              appointment_id: appointmentId,
              session_id: session.id,
              role,
              pet_name: petName,
              vet_name: role === 'vet' ? profile.full_name : undefined,
              vet_avatar: role === 'vet' ? profile.avatar_url : undefined,
              owner_name: role === 'owner' ? profile.full_name : undefined,
              appointment_date: appt.appointment_date,
              appointment_time: appt.appointment_time,
              appointment_type: appt.appointment_type,
              reason: appt.reason,
            },
          }).then(({ error: e }) => { if (e) console.error('[call/ring] notif error:', e) })
        }
      }

      return NextResponse.json({ sessionId: session.id })
    }

    // ─────────────────────────────────────────────────────────────────────────
    // ACCIÓN: accept — el vet acepta la llamada del tutor
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'accept') {
      if (!existingSession) {
        return NextResponse.json({ error: 'No hay llamada activa para aceptar' }, { status: 404 })
      }

      if (existingSession.status === 'active') {
        return NextResponse.json({ sessionId: existingSession.id, status: 'active' })
      }

      const { data: updatedSession, error: updateErr } = await admin
        .from('call_sessions')
        .update({ 
          status: 'active', 
          started_at: existingSession.started_at || new Date().toISOString() 
        })
        .eq('id', existingSession.id)
        .eq('status', 'ringing')
        .select()
        .single()

      if (updateErr || !updatedSession) {
        return NextResponse.json({ error: 'La sesión no está en estado de espera' }, { status: 400 })
      }

      // Notificar al tutor que el vet aceptó
      void admin.from('notifications').insert({
        recipient_id: appt.owner_id,
        sender_id:    profile.id,
        type:         'video_call_accepted',
        title:        'Veterinario en sala',
        body:         `${profile.full_name} ha aceptado la consulta virtual de ${petName}. ¡Puedes comenzar!`,
        action_url:   `/owner/appointments/${appointmentId}`,
        metadata:     { appointment_id: appointmentId, session_id: existingSession.id },
      }).then(({ error: e }) => { if (e) console.error('[call/accept] notif error:', e) })

      return NextResponse.json({ sessionId: existingSession.id, status: 'active' })
    }

    // ─────────────────────────────────────────────────────────────────────────
    // ACCIÓN: reject — el vet rechaza la llamada
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'reject') {
      if (!existingSession) {
        return NextResponse.json({ error: 'No hay llamada activa para rechazar' }, { status: 404 })
      }

      if (existingSession.status !== 'ringing') {
        return NextResponse.json({ error: 'Solo se pueden rechazar llamadas en estado de espera (ringing)' }, { status: 400 })
      }

      const { data: updatedSession, error: updateError } = await admin
        .from('call_sessions')
        .update({
          status:           'rejected',
          ended_at:         new Date().toISOString(),
          ended_by_role:    role,
          rejection_reason: rejection_reason ?? 'No disponible en este momento',
        })
        .eq('id', existingSession.id)
        .eq('status', 'ringing')
        .select()
        .single()

      if (updateError || !updatedSession) {
        return NextResponse.json({ error: 'La llamada ya fue aceptada o no está en espera' }, { status: 400 })
      }

      // Notificar al participante correspondiente
      if (verifiedRole === 'vet') {
        void admin.from('notifications').insert({
          recipient_id: appt.owner_id,
          sender_id:    profile.id,
          type:         'video_call_rejected',
          title:        'Veterinario no disponible',
          body:         rejection_reason ?? 'El veterinario no está disponible en este momento.',
          action_url:   `/owner/appointments/${appointmentId}`,
          metadata:     { appointment_id: appointmentId, session_id: existingSession.id },
        }).then(({ error: e }) => { if (e) console.error('[call/reject] notif error:', e) })
      } else if (appt.vet_id) {
        void admin.from('notifications').insert({
          recipient_id: appt.vet_id,
          sender_id:    profile.id,
          type:         'video_call_cancelled',
          title:        'Llamada cancelada',
          body:         `El tutor de ${petName} canceló la llamada.`,
          action_url:   `/vet/appointments/${appointmentId}`,
          metadata:     { appointment_id: appointmentId, session_id: existingSession.id },
        }).then(({ error: e }) => { if (e) console.error('[call/reject] notif error:', e) })
      }

      return NextResponse.json({ sessionId: existingSession.id, status: 'rejected' })
    }

    // ─────────────────────────────────────────────────────────────────────────
    // ACCIÓN: end — finalización por el veterinario o el cliente
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'end') {
      if (!existingSession) {
        // Sesión ya cerrada — idempotente, no es un error
        return NextResponse.json({ alreadyEnded: true })
      }

      let durationSeconds = 0
      if (existingSession.status === 'active' && existingSession.started_at) {
        const start = new Date(existingSession.started_at).getTime()
        const end = Date.now()
        durationSeconds = Math.max(0, Math.floor((end - start) / 1000))
      }

      // Obtener la duración contratada del servicio en segundos
      const { data: services } = await admin
        .from('appointment_services')
        .select('medical_services(duration_minutes)')
        .eq('appointment_id', appointmentId)

      let serviceDurationMinutes = appt.duration || 30
      if (services && services.length > 0) {
        const sumMinutes = services.reduce((acc: number, s: any) => acc + (s.medical_services?.duration_minutes || 0), 0)
        if (sumMinutes > 0) serviceDurationMinutes = sumMinutes
      }

      const serviceDurationSeconds = serviceDurationMinutes * 60
      // Tolerancia: se considera completado si transcurrió al menos el 80% del tiempo
      const thresholdSeconds = serviceDurationSeconds * 0.8
      const isServiceTimeElapsed = durationSeconds >= thresholdSeconds || (existingSession.started_at && (Date.now() - new Date(existingSession.started_at).getTime() >= thresholdSeconds * 1000))
      const isEarlyTermination = role === 'vet' && existingSession.started_at && !isServiceTimeElapsed

      await admin
        .from('call_sessions')
        .update({
          status:           'ended',
          ended_at:         new Date().toISOString(),
          ended_by_role:    role,
          duration_seconds: durationSeconds,
          rejection_reason: isEarlyTermination ? 'Salida antes de culminar el tiempo del servicio' : null,
        })
        .eq('id', existingSession.id)

      let invoiceId: string | null = null

      // Solo dar por completada la cita si la llamada estuvo activa Y no está ya terminada
      if (existingSession.status === 'active' && ['pending', 'confirmed'].includes(appt.status)) {
        // 1. Si finaliza el veterinario, intentar la transacción RPC para generar factura y cierre formal
        if (verifiedRole === 'vet' && appt.vet_id) {
          try {
            const rpcRes = await admin.rpc('close_appointment_transaction', {
              p_appointment_id: appointmentId,
              p_vet_id:         appt.vet_id,
            })
            if (rpcRes.error) {
              console.error('[call/end] Error en RPC close_appointment_transaction:', rpcRes.error)
              throw new Error(`RPC Error: ${rpcRes.error.message}`)
            }
            if (rpcRes.data?.invoiceId) {
              invoiceId = rpcRes.data.invoiceId
            }
          } catch (e) {
            console.error('[call/end] Fallo en RPC close_appointment_transaction:', e)
            throw e // Propagar error para evitar completar la cita sin la transacción correcta
          }
        }

        // 2. Garantizar que la cita quede marcada como 'completed' en la base de datos
        await admin
          .from('appointments')
          .update({
            status: 'completed',
            updated_at: new Date().toISOString(),
          })
          .eq('id', appointmentId)
          .in('status', ['pending', 'confirmed'])
      }

      // Notificar al otro participante que la llamada terminó
      const otherParticipantId = role === 'vet' ? appt.owner_id : appt.vet_id
      if (otherParticipantId) {
        void admin.from('notifications').insert({
          recipient_id: otherParticipantId,
          sender_id:    profile.id,
          type:         'video_call_ended',
          title:        'Consulta finalizada',
          body:         `La consulta virtual de ${petName} ha finalizado.`,
          action_url:   role === 'vet'
            ? `/owner/appointments/${appointmentId}`
            : `/vet/appointments/${appointmentId}`,
          metadata:     { appointment_id: appointmentId, session_id: existingSession.id },
        }).then(({ error: e }) => { if (e) console.error('[call/end] notif error:', e) })
      }

      // Limpiar el tier acordado en Redis para que una reconexión o nueva llamada
      // a esta cita empiece con routing fresco en lugar de heredar el tier anterior.
      await redis.del(`telemed:appointment_tier:${appointmentId}`).catch(err => {
        console.error('[call/end] Redis del appointment_tier error:', err)
      })

      return NextResponse.json({
        sessionId: existingSession.id,
        status: 'ended',
        invoiceId,
        isEarlyTermination: Boolean(isEarlyTermination)
      })
    }

    return NextResponse.json({ error: 'Acción no procesada' }, { status: 400 })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error interno del servidor'
    console.error('[api/appointments/[id]/call] Unhandled error:', err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
