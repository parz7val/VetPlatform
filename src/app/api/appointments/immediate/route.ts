import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDate } from '@/lib/utils/date'
import { getLocalDateString, getLocalTimeString } from '@/lib/utils/time'

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const { pet_id, vet_id, modality } = await req.json().catch(() => ({})) as { pet_id?: string; vet_id?: string; modality?: string }
    if (!pet_id || !vet_id) return NextResponse.json({ error: 'Faltan datos' }, { status: 400 })

    const validModalities = ['videollamada', 'presencial', 'ambas']
    const sanitizedModality = validModalities.includes(modality ?? '') ? modality : 'videollamada'

    const admin = createAdminClient()

    const [{ data: profile }, { data: pet }, { data: vet }] = await Promise.all([
      supabase.from('profiles').select('id, full_name').eq('user_id', user.id).single(),
      admin.from('pets').select('name, species, owner_id').eq('id', pet_id).single(),
      admin.from('profiles').select('id, full_name, role, user_id, is_available').eq('id', vet_id).single(),
    ])

    if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })
    if (!pet) return NextResponse.json({ error: 'Mascota no encontrada' }, { status: 404 })
    if (!vet)     return NextResponse.json({ error: 'Veterinario no encontrado' }, { status: 404 })

    if (!['veterinarian'].includes(vet.role ?? '')) {
      return NextResponse.json({ error: 'Perfil seleccionado no es un veterinario' }, { status: 400 })
    }

    // A-3: Validar que el veterinario esté disponible en línea
    if (!vet.is_available) {
      return NextResponse.json(
        { error: 'El profesional no se encuentra disponible para videollamadas inmediatas' },
        { status: 409 }
      )
    }

    // Security: check pet ownership
    const isOwner = pet.owner_id === profile.id || pet.owner_id === user.id
    if (!isOwner) {
      return NextResponse.json({ error: 'No autorizado para esta mascota' }, { status: 403 })
    }

    const now  = new Date()
    const date = getLocalDateString(now, 'Europe/Madrid')
    const time = `${getLocalTimeString(now, 'Europe/Madrid')}:00`

    // 1. Fetch active virtual service of the vet to get the price
    let service = null
    const { data: virtualService } = await admin
      .from('medical_services')
      .select('id, price')
      .eq('vet_id', vet.id)
      .eq('is_active', true)
      .or('modality.eq.videollamada,modality.eq.ambas')
      .limit(1)
      .maybeSingle()

    service = virtualService

    if (!service) {
      // Fallback: any active service
      const { data: anyService } = await admin
        .from('medical_services')
        .select('id, price')
        .eq('vet_id', vet.id)
        .eq('is_active', true)
        .limit(1)
        .maybeSingle()
      service = anyService
    }

    const price = service ? Number(service.price) : 0

    const { data: appt, error } = await admin.from('appointments').insert({
      pet_id,
      owner_id:         profile.id,
      vet_id:           vet.id,
      appointment_date: date,
      appointment_time: time,
      reason:           `[IMMEDIATE] Consulta virtual inmediata — ${pet.name}`,
      status:           'confirmed',
      is_virtual:       true,
      appointment_type: 'inmediata',
      modality:         sanitizedModality,
    }).select().single()

    if (error || !appt) return NextResponse.json({ error: error?.message || 'Error al agendar la cita' }, { status: 400 })

    // 2. Associate medical service to appointment if found
    if (service) {
      await admin.from('appointment_services').insert({
        appointment_id: appt.id,
        service_id: service.id,
        price_snapshot: price,
      })
    }

    // 3. Notify the tutor/owner
    const timeFormatted = time.slice(0, 5)
    const priceFormatted = formatCurrency(price)

    await admin.from('notifications').insert({
      recipient_id: profile.id, // The tutor
      sender_id: vet.id,
      type: 'appointment_request',
      title: 'Solicitud de Cita Enviada',
      body: `Se ha enviado una solicitud de cita por videollamada inmediata al tutor ${profile.full_name ?? 'tutor'} para atender a la mascota ${pet.name}. Hora: ${timeFormatted}. Precio: ${priceFormatted}.`,
      action_url: `/owner/appointments/${appt.id}`,
      metadata: {
        appointment_id: appt.id,
        pet_id: pet_id,
      }
    })

    // 4. Notify the veterinarian
    const dateFormatted = formatDate(date, { customOptions: { day: 'numeric', month: 'long' } })
    const bodyMsgVet = `${profile.full_name ?? 'Un tutor'} ha aceptado e iniciado una cita inmediata para ${pet.name} hoy (${dateFormatted}) a las ${timeFormatted}.`

    await admin.from('notifications').insert({
      recipient_id: vet.id, // The vet
      sender_id: profile.id, // The tutor
      type: 'video_call_ringing',
      title: 'Cita Inmediata Aceptada',
      body: bodyMsgVet,
      action_url: `/vet/appointments/${appt.id}`,
      metadata: {
        appointment_id: appt.id,
        pet_id: pet_id,
        pet_name: pet.name,
        owner_name: profile.full_name ?? 'Tutor',
        reason: appt.reason,
        appointment_type: 'inmediata',
      }
    })

    return NextResponse.json({ appointment: appt })
  } catch (error) {
    console.error('[ImmediateAppointment] Error:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}
