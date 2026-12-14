import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { invalidatePetVaccinesCache } from '@/lib/cache/petVaccinesCache'
import { registerOwnerVaccine } from '@/services/owner/vaccines'

export const maxDuration = 30
export const dynamic = 'force-dynamic'

const OwnerVaccinePayloadSchema = z.object({
  pet_id: z.string().trim().min(1, 'pet_id requerido').max(64),
  name: z.string().trim().min(1, 'El nombre de la vacuna es obligatorio').max(100, 'Nombre demasiado largo'),
  applied_date: z.string().trim().optional().nullable().refine((val) => {
    if (!val) return true
    if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false
    const d = new Date(val + 'T00:00:00Z')
    const today = new Date()
    today.setUTCHours(23, 59, 59, 999)
    return !isNaN(d.getTime()) && d <= today && d.getUTCFullYear() >= 1990
  }, 'La fecha de aplicación no puede ser futura ni anterior a 1990'),
  next_date: z.string().trim().optional().nullable().refine((val) => {
    if (!val) return true
    return /^\d{4}-\d{2}-\d{2}$/.test(val)
  }, 'Formato de fecha de refuerzo inválido (YYYY-MM-DD)'),
  lot: z.string().trim().max(50, 'Lote demasiado largo').optional().nullable(),
  notes: z.string().trim().max(500, 'Notas demasiado largas').optional().nullable(),
}).refine((data) => {
  if (data.applied_date && data.next_date) {
    return data.next_date >= data.applied_date
  }
  return true
}, {
  message: 'La fecha de próximo refuerzo no puede ser anterior a la de aplicación',
  path: ['next_date'],
})

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()
    const { data: profile } = await admin.from('profiles')
      .select('id, role').eq('user_id', user.id).single()
    if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

    const body = await req.json().catch(() => ({}))
    const parsed = OwnerVaccinePayloadSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({
        error: parsed.error.issues[0]?.message || 'Datos de vacuna inválidos',
        details: parsed.error.issues,
      }, { status: 400 })
    }

    const { pet_id, name, applied_date, next_date, lot, notes } = parsed.data

    const record = await registerOwnerVaccine(admin, profile.id, {
      pet_id,
      vaccine_name: name,
      application_date: applied_date || null,
      next_due_date: next_date || null,
      lot: lot || null,
      notes: notes || null,
    })

    if (!record) {
      return NextResponse.json({ error: 'No se pudo registrar la vacuna' }, { status: 400 })
    }

    await invalidatePetVaccinesCache(pet_id)
    return NextResponse.json({ ok: true, record })
  } catch (err: any) {
    console.error('[owner/vaccines] unexpected error:', err)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}
