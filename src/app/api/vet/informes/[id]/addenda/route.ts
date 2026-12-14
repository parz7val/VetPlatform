import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * POST /api/vet/informes/[id]/addenda
 *
 * Corrections to an already-published medical_records row do NOT go through
 * PATCH — that endpoint enforces a hard 409 on published content
 * (RECORD_PUBLISHED). Instead, corrections are recorded here as an
 * append-only addendum. The original record is never touched.
 *
 * record_addenda has a DB-level BEFORE UPDATE/DELETE trigger that raises even
 * for the service-role client, so append-only holds regardless of app code.
 */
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

    const { data: profile } = await admin
      .from('profiles')
      .select('id, role')
      .eq('user_id', user.id)
      .single()

    if (!profile || !['veterinarian', 'superadmin'].includes(profile.role)) {
      return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
    }

    const { data: record } = await admin
      .from('medical_records')
      .select('id, vet_id, is_published')
      .eq('id', id)
      .single()

    if (!record) {
      return NextResponse.json({ error: 'Informe no encontrado' }, { status: 404 })
    }

    if (record.vet_id !== profile.id && profile.role !== 'superadmin') {
      return NextResponse.json({ error: 'No tienes permisos para modificar este informe' }, { status: 403 })
    }

    if (!record.is_published) {
      return NextResponse.json(
        { error: 'El informe debe estar publicado para agregar una adenda. Editá el borrador directamente.' },
        { status: 400 }
      )
    }

    const body = await req.json().catch(() => ({}))
    const addendumBody = typeof body?.body === 'string' ? body.body.trim() : ''

    if (!addendumBody) {
      return NextResponse.json({ error: 'El contenido de la adenda no puede estar vacío' }, { status: 400 })
    }

    const { data: addendum, error } = await admin
      .from('record_addenda')
      .insert({
        record_id: id,
        author_id: profile.id,
        body: addendumBody,
      })
      .select()
      .single()

    if (error) {
      // Migration 0001 not applied yet — record_addenda doesn't exist.
      // PostgREST reports a table absent from its schema cache as PGRST205,
      // not the underlying Postgres 42P01 — that is the code production
      // actually sees. 42P01 is kept as belt-and-braces.
      if (error.code === '42P01' || error.code === 'PGRST205') {
        return NextResponse.json(
          { error: 'La tabla record_addenda no existe todavía. Aplicá supabase/migrations/0001_record_addenda_and_prescription_idempotency.sql.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ ok: true, addendum }, { status: 201 })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Internal Server Error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
