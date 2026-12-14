import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getLocalDateString } from '@/lib/utils/time'

export const dynamic = 'force-dynamic'

/**
 * GET /api/appointments/active-call
 * Retorna la sesión de llamada activa o en espera (ringing) para el usuario autenticado (tutor o veterinario).
 * Desacopla a los hooks de cliente de consultar directamente la tabla appointments.
 */
export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ activeCall: null }, { status: 401 })

    const admin = createAdminClient()

    // 1. Obtener perfil
    const { data: profile } = await admin
      .from('profiles')
      .select('id, role, full_name')
      .eq('user_id', user.id)
      .maybeSingle()

    const profileId = profile?.id ?? user.id

    // 2. Buscar citas confirmadas asociadas al usuario
    const apptsQuery = admin
      .from('appointments')
      .select(`
        id,
        appointment_date,
        appointment_time,
        appointment_type,
        reason,
        pets ( id, name, species, breed ),
        profiles!appointments_owner_id_fkey ( id, full_name, email ),
        vet_profile:profiles!appointments_vet_id_fkey ( id, full_name, email, avatar_url )
      `)
      .eq('status', 'confirmed')
      .or(`vet_id.eq.${profileId},owner_id.eq.${profileId}`)

    const { data: appts } = await apptsQuery

    if (!appts || appts.length === 0) {
      return NextResponse.json({ activeCall: null })
    }

    const apptIds = appts.map(a => a.id)

    // 3. Buscar call_sessions en estado ringing o active
    const { data: sessions } = await admin
      .from('call_sessions')
      .select('id, appointment_id, status, created_at')
      .in('appointment_id', apptIds)
      .in('status', ['ringing', 'active'])
      .order('created_at', { ascending: false })

    if (!sessions || sessions.length === 0) {
      return NextResponse.json({ activeCall: null })
    }

    const now = Date.now()
    const todayStr = getLocalDateString(new Date(), 'Europe/Madrid')
    const staleIds: string[] = []
    let validSession: typeof sessions[0] | null = null
    let targetAppt: typeof appts[0] | null = null

    for (const s of sessions) {
      const apptInfo = appts.find(a => a.id === s.appointment_id)
      const createdAtMs = new Date(s.created_at).getTime()
      const ageMs = now - createdAtMs

      const cleanApptDate = apptInfo?.appointment_date ? String(apptInfo.appointment_date).split('T')[0] : null
      const isPastDate = Boolean(
        apptInfo?.appointment_type !== 'inmediata' &&
        cleanApptDate &&
        cleanApptDate >= '2020-01-01' &&
        cleanApptDate < todayStr
      )
      const isRingingStale = s.status === 'ringing' && ageMs > 3 * 60 * 1000
      const isActiveStale = s.status === 'active' && ageMs > 3 * 3600 * 1000

      if (isPastDate || isRingingStale || isActiveStale) {
        staleIds.push(s.id)
      } else if (!validSession) {
        validSession = s
        targetAppt = apptInfo ?? null
      }
    }

    // Limpiar sesiones obsoletas
    if (staleIds.length > 0) {
      try {
        await admin
          .from('call_sessions')
          .update({ status: 'ended', ended_at: new Date().toISOString() })
          .in('id', staleIds)
      } catch (err: any) {
        console.error('[GET /api/appointments/active-call] Error clearing stale sessions:', err)
      }
    }

    if (!validSession || !targetAppt) {
      return NextResponse.json({ activeCall: null })
    }

    const pet = Array.isArray(targetAppt.pets) ? targetAppt.pets[0] : targetAppt.pets
    const owner = Array.isArray(targetAppt.profiles) ? targetAppt.profiles[0] : targetAppt.profiles
    const vet = Array.isArray(targetAppt.vet_profile) ? targetAppt.vet_profile[0] : targetAppt.vet_profile

    return NextResponse.json({
      activeCall: {
        id: targetAppt.id,
        appointment_id: targetAppt.id,
        session_id: validSession.id,
        status: validSession.status,
        appointment_date: targetAppt.appointment_date,
        appointment_time: targetAppt.appointment_time,
        appointment_type: targetAppt.appointment_type,
        reason: targetAppt.reason,
        pet_name: pet?.name ?? '—',
        owner_name: owner?.full_name ?? '—',
        vet_name: vet?.full_name ?? '—',
        vet_avatar: vet?.avatar_url ?? null,
      }
    })
  } catch (err: any) {
    console.error('[GET /api/appointments/active-call] Error:', err)
    return NextResponse.json({ activeCall: null, error: err.message }, { status: 500 })
  }
}
