import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { evaluatePatch, type PatchGuardBody } from '@/lib/informes/patch-guard'
import { publishRecord } from '@/lib/informes/publish-record'

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()

    // Obtener el perfil del veterinario
    const { data: profile } = await admin
      .from('profiles')
      .select('id, role, full_name')
      .eq('user_id', user.id)
      .single()

    if (!profile || !['veterinarian', 'superadmin'].includes(profile.role)) {
      return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
    }

    // Obtener el estado actual del informe para validar autoría y aplicar el guard de inmutabilidad
    const { data: existingRecord } = await admin
      .from('medical_records')
      .select('vet_id, is_published')
      .eq('id', id)
      .single()

    if (!existingRecord) {
      return NextResponse.json({ error: 'Informe no encontrado' }, { status: 404 })
    }

    // El autor original o superadmin puede modificar
    if (existingRecord.vet_id !== profile.id && profile.role !== 'superadmin') {
      return NextResponse.json({ error: 'No tienes permisos para modificar este informe' }, { status: 403 })
    }

    const body = (await req.json().catch(() => ({}))) as PatchGuardBody
    const decision = evaluatePatch({ is_published: existingRecord.is_published === true }, body)

    if (!decision.allow) {
      return NextResponse.json({ error: decision.reason, code: decision.code }, { status: decision.status })
    }

    // ── noop: already-published record re-confirms is_published:true ──────
    // Idempotent — no DB write, no prescription, no notification.
    if (decision.action === 'noop') {
      const { data: record } = await admin
        .from('medical_records')
        .select()
        .eq('id', id)
        .single()
      return NextResponse.json({ ok: true, record })
    }

    // ── update: draft content edit, no publish transition ──────────────────
    // The `.not('is_published', 'is', true)` guard closes the TOCTOU window:
    // a concurrent publish (request A) may land between our pre-read above and
    // this write (request B). Without this predicate in the WHERE, request B
    // would mutate/un-publish a record that is now published. NULL-safe (also
    // matches legacy rows where is_published is NULL, not just false).
    if (decision.action === 'update') {
      const updatePayload: Record<string, unknown> = { ...decision.contentPatch }
      if (decision.is_published !== undefined) updatePayload.is_published = decision.is_published

      const { data: updatedRows, error: updateError } = await admin
        .from('medical_records')
        .update(updatePayload)
        .eq('id', id)
        .not('is_published', 'is', true)
        .select()

      if (updateError) {
        return NextResponse.json({ error: updateError.message }, { status: 400 })
      }

      if (!updatedRows || updatedRows.length === 0) {
        // Zero rows matched — either the record was published by a concurrent
        // request after our pre-read (409), or it no longer exists (404).
        const { data: current } = await admin
          .from('medical_records')
          .select('id')
          .eq('id', id)
          .single()

        if (!current) {
          return NextResponse.json({ error: 'Informe no encontrado' }, { status: 404 })
        }
        return NextResponse.json(
          { error: 'El informe ya fue publicado', code: 'RECORD_PUBLISHED' },
          { status: 409 }
        )
      }

      return NextResponse.json({ ok: true, record: updatedRows[0] })
    }

    // ── publish: atomic one-way flip (borrador → publicado) ────────────────
    const pubResult = await publishRecord({
      admin,
      recordId: id,
      profile,
      contentPatch: decision.contentPatch,
    })

    if (!pubResult.ok) {
      return NextResponse.json(
        { error: pubResult.error, code: pubResult.code },
        { status: pubResult.status ?? 400 }
      )
    }

    return NextResponse.json({ ok: true, record: pubResult.record })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Internal Server Error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
