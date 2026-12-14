import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { formatDate } from '@/lib/utils/date'
import { revalidatePath } from 'next/cache'

const RejectSchema = z.object({
  // After trim, treat empty string as "no reason given" (→ undefined / null in DB)
  // instead of persisting "" — keeps the column semantically nullable.
  cancellation_reason: z
    .string()
    .trim()
    .max(500)
    .transform(v => (v.length === 0 ? undefined : v))
    .optional(),
}).strict()

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const admin = createAdminClient()

  const { data: profile } = await admin.from('profiles')
    .select('id, role, full_name').eq('user_id', user.id).single()
  if (!profile || !['veterinarian'].includes(profile.role)) {
    return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
  }

  const parsed = RejectSchema.safeParse(await req.json().catch(() => ({})))
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos inválidos', details: parsed.error.flatten() },
      { status: 400 },
    )
  }
  const cancellation_reason = parsed.data.cancellation_reason ?? null

  // Pre-fetch para BOLA check y Security Audit
  const { data: apptCheck } = await admin.from('appointments').select('vet_id').eq('id', id).maybeSingle()
  if (apptCheck && apptCheck.vet_id && apptCheck.vet_id !== profile.id && apptCheck.vet_id !== user.id) {
    console.error(`[SECURITY AUDIT] BOLA attempt: Vet ${profile.id} intentó rechazar la cita ${id} asignada a ${apptCheck.vet_id}`);
    return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
  }

  let updateQuery = admin.from('appointments')
    .update({ status: 'cancelled', cancellation_reason, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('status', 'pending')

  if (user.id !== profile.id) {
    updateQuery = updateQuery.or(`vet_id.eq.${profile.id},vet_id.eq.${user.id}`)
  } else {
    updateQuery = updateQuery.eq('vet_id', profile.id)
  }

  const { data: updatedAppt, error } = await updateQuery
    .select('owner_id, pet_id, appointment_date, appointment_time, pets(name)')
    .maybeSingle()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!updatedAppt) return NextResponse.json({ error: 'Cita no encontrada o ya procesada' }, { status: 404 })

  const apptData = updatedAppt as any
  const petName = apptData.pets?.name ?? 'tu mascota'
  const dateFormatted = apptData.appointment_date 
    ? formatDate(apptData.appointment_date, { customOptions: { day: 'numeric', month: 'long' } })
    : ''

  // Inyectar notificación in-app para el tutor (owner)
  await admin.from('notifications').insert({
    recipient_id: apptData.owner_id,
    sender_id: profile.id, // Veterinario que cancela/rechaza
    type: 'appointment_rejected',
    title: 'Solicitud de Cita Rechazada',
    body: `Tu solicitud para ${petName} con el veterinario ${profile.full_name ?? ''}${dateFormatted ? ` el ${dateFormatted}` : ''} ha sido rechazada.${cancellation_reason ? ` Motivo: ${cancellation_reason}` : ''}`,
    action_url: '/owner/appointments',
    metadata: {
      appointment_id: id,
      cancellation_reason,
      pet_id: apptData.pet_id,
    }
  })

  revalidatePath('/owner/dashboard')
  revalidatePath('/owner/appointments')

  return NextResponse.json({ ok: true })
}
