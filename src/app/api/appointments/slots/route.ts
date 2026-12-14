import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { z } from 'zod'


import { timeToMinutes, getLocalDateString, getLocalTimeString } from '@/lib/utils/time'
import { parseSafeDate } from '@/lib/utils/date'

const querySchema = z.object({
  vetId: z.string().uuid('vetId debe ser un UUID válido'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date debe tener el formato YYYY-MM-DD').refine((val) => {
    const d = new Date(val)
    return !isNaN(d.getTime()) && val === d.toISOString().split('T')[0]
  }, 'Fecha inexistente o inválida')
})

// GET /api/appointments/slots?vetId=X&date=YYYY-MM-DD
// Returns: { slots: { time: string; available: boolean }[] }
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const searchParams = req.nextUrl.searchParams
  const vetId = searchParams.get('vetId') ?? searchParams.get('vet_id')
  const date = searchParams.get('date')

  const parsed = querySchema.safeParse({ vetId, date })
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Parámetros inválidos' }, { status: 400 })
  }
  const { vetId: validatedVetId, date: validatedDate } = parsed.data

  const admin = createAdminClient()

  const { data: vetProfile } = await admin
    .from('profiles')
    .select('id, timezone')
    .eq('id', validatedVetId)
    .maybeSingle()

  const clinicTimeZone = (vetProfile as any)?.timezone || 'Europe/Madrid'


  const dateObj = parseSafeDate(validatedDate)
  if (!dateObj) {
    return NextResponse.json({ error: 'Fecha inválida' }, { status: 400 })
  }
  const dayOfWeek = dateObj.getDay()

  const { data: schedules } = await admin
    .from('clinic_schedules')
    .select('start_time, end_time, slot_duration, buffer_minutes')
    .eq('vet_profile_id', validatedVetId)
    .eq('day_of_week', dayOfWeek)
    .eq('is_active', true)

  if (!schedules || schedules.length === 0) return NextResponse.json({ slots: [] })

  // Generate slots across all schedule blocks (supports split shifts)
  const slots: { time: string; available: boolean; duration: number }[] = []
  const seenTimes = new Set<string>()

  for (const schedule of schedules) {
    const [sh, sm] = schedule.start_time.split(':').map(Number)
    const [eh, em] = schedule.end_time.split(':').map(Number)
    const slotDuration = schedule.slot_duration ?? 30
    const bufferMinutes = schedule.buffer_minutes ?? 0
    let cur = sh * 60 + sm
    const end = eh * 60 + em

    while (cur + slotDuration + bufferMinutes <= end) {
      const hh = String(Math.floor(cur / 60)).padStart(2, '0')
      const mm = String(cur % 60).padStart(2, '0')
      const timeStr = `${hh}:${mm}`
      if (!seenTimes.has(timeStr)) {
        seenTimes.add(timeStr)
        slots.push({ time: timeStr, available: true, duration: slotDuration })
      }
      cur += slotDuration
    }
  }

  slots.sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time))

  // Obtener perfil del tutor autenticado para verificar sus citas ocupadas
  const { data: ownerProfile } = await admin
    .from('profiles')
    .select('id')
    .eq('user_id', user.id)
    .maybeSingle()

  const ownerId = ownerProfile?.id || user.id

  // Mark booked slots considering both vet availability and tutor existing appointments
  const { data: taken } = await admin
    .from('appointments')
    .select('appointment_time, duration, status, created_at, appointment_services(medical_services(rest_minutes))')
    .eq('appointment_date', validatedDate)
    .or(`vet_id.eq.${validatedVetId},owner_id.eq.${ownerId}`)

  const activeTaken = (taken ?? []).filter(t => {
    if (t.status === 'confirmed') return true
    if (t.status === 'pending' || t.status === 'pending_payment') {
      const createdAt = t.created_at ? new Date(t.created_at).getTime() : 0
      return (Date.now() - createdAt) < 30 * 60 * 1000
    }
    return false
  })

  const parsedTaken = activeTaken.map(t => {
    const startMin = timeToMinutes((t.appointment_time || '00:00').substring(0, 5))
    const duration = t.duration ?? 30
    
    let scheduleBuffer = 0
    for (const schedule of schedules) {
      const sh = timeToMinutes(schedule.start_time)
      const eh = timeToMinutes(schedule.end_time)
      if (startMin >= sh && startMin < eh) {
        scheduleBuffer = schedule.buffer_minutes ?? 0
        break
      }
    }
    if (scheduleBuffer === 0 && schedules.length > 0) {
      scheduleBuffer = schedules[0].buffer_minutes ?? 0
    }

    const apptServices = (t.appointment_services as any[]) || []
    const serviceRestMax = apptServices.reduce((max, s) => {
      const rest = s.medical_services?.rest_minutes ?? 0
      return Math.max(max, rest)
    }, 0)
    const effectiveRest = Math.max(scheduleBuffer, serviceRestMax)
    return {
      start: startMin,
      end: startMin + duration + effectiveRest
    }
  })

  const now = new Date()
  const todayStr = getLocalDateString(now, clinicTimeZone)
  const nowTimeStr = getLocalTimeString(now, clinicTimeZone)

  slots.forEach(s => {
    // Si la fecha consultada es anterior a hoy, o es hoy y la hora ya transcurrió en la clínica:
    if (validatedDate < todayStr || (validatedDate === todayStr && s.time <= nowTimeStr)) {
      s.available = false
      return
    }

    const slotStart = timeToMinutes(s.time)
    const slotEnd = slotStart + s.duration
    
    // Regla matemática: Inicio_1 < Fin_2 AND Fin_1 > Inicio_2
    const overlaps = parsedTaken.some(t => slotStart < t.end && slotEnd > t.start)
    if (overlaps) {
      s.available = false
    }
  })

  const resultSlots = slots.map(s => ({ time: s.time, available: s.available }))
  return NextResponse.json({ slots: resultSlots })
}
