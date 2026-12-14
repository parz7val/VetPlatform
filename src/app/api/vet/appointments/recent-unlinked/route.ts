import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { reconcileExpiredAppointments } from '@/lib/utils/appointments-reconciliation'

import { getLocalDateString } from '@/lib/utils/time'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()

    // Obtener perfil de veterinario
    const { data: profile } = await admin
      .from('profiles')
      .select('id')
      .eq('user_id', user.id)
      .single()

    if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

    await reconcileExpiredAppointments(admin, { vetId: profile.id })

    // Intervalo de las últimas 48 horas
    const limitDate = new Date()
    limitDate.setDate(limitDate.getDate() - 2)
    const limitDateStr = getLocalDateString(limitDate)

    const { data: appointments, error } = await admin
      .from('appointments')
      .select(`
        id,
        appointment_date,
        appointment_time,
        reason,
        appointment_type,
        status,
        pet_id,
        pets (
          id,
          name,
          species,
          breed,
          assigned_vet_id
        ),
        owner_id,
        profiles!appointments_owner_id_fkey (
          id,
          full_name,
          email
        )
      `)
      .eq('vet_id', profile.id)
      .gte('appointment_date', limitDateStr)
      .order('appointment_date', { ascending: false })

    if (error) {
      console.error('Database query error:', error)
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    // Filtrar citas en memoria para identificar las que no están vinculadas o son inmediatas
    const filtered = (appointments ?? []).filter((appt: any) => {
      const isImmediate = appt.appointment_type === 'inmediata' || appt.appointment_type === 'immediate'

      // Si no hay información de mascota, no se puede verificar (o es inválida)
      if (!appt.pets) return false;

      // Verificar si la mascota está asignada a este veterinario
      const isLinked = appt.pets.assigned_vet_id === profile.id;

      return isImmediate || !isLinked;
    });

    return NextResponse.json({ success: true, appointments: filtered })
  } catch (err) {
    console.error('Recent unlinked appointments error:', err)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}
