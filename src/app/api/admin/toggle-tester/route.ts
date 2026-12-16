import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()
    const { data: profile } = await admin
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (profile?.role !== 'superadmin') {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    const { userId, isTester } = await req.json().catch(() => ({}))
    if (!userId || typeof userId !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(userId)) {
      return NextResponse.json({ error: 'ID de usuario requerido o inválido' }, { status: 400 })
    }

    // 1. Localizar perfil objetivo por user_id O por id
    let targetProfile: any = null
    let findErr: any = null

    const profileQuery = admin
      .from('profiles')
      .select('id, user_id, is_tester')

    if (typeof profileQuery.or === 'function') {
      const orQuery = profileQuery.or(`user_id.eq.${userId},id.eq.${userId}`)
      const res = typeof orQuery.maybeSingle === 'function' ? await orQuery.maybeSingle() : await orQuery.single?.()
      targetProfile = res?.data
      findErr = res?.error
    } else {
      const eqQuery = profileQuery.eq('user_id', userId)
      const res = typeof eqQuery.maybeSingle === 'function' ? await eqQuery.maybeSingle() : await eqQuery.single?.()
      targetProfile = res?.data
      findErr = res?.error
    }

    if (!targetProfile && !findErr) {
      const fallbackQuery = admin.from('profiles').select('id, user_id, is_tester').eq('id', userId)
      const fallback = typeof fallbackQuery.maybeSingle === 'function' ? await fallbackQuery.maybeSingle() : await fallbackQuery.single?.()
      if (fallback?.data) {
        targetProfile = fallback.data
      }
    }

    if (findErr || !targetProfile) {
      return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 404 })
    }

    // 2. Actualizar tabla profiles por id primario (o user_id/userId)
    const targetPkField = targetProfile.id ? 'id' : 'user_id'
    const targetPkVal = targetProfile.id || targetProfile.user_id || userId
    const { error: updateErr } = await admin
      .from('profiles')
      .update({ is_tester: !!isTester })
      .eq(targetPkField, targetPkVal)

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 })
    }

    // 3. Sincronizar metadatos de auth.users si tiene user_id y está disponible la API
    if (targetProfile.user_id && admin.auth?.admin?.updateUserById) {
      try {
        await admin.auth.admin.updateUserById(targetProfile.user_id, {
          user_metadata: { is_tester: !!isTester },
          app_metadata: { is_tester: !!isTester },
        })
      } catch (authErr) {
        console.warn('[toggle-tester route] No se pudo actualizar metadatos auth:', authErr)
      }
    }

    try {
      await admin.from('audit_logs').insert({
        action: 'toggle_tester',
        target_user_id: targetProfile.user_id || targetProfile.id || userId,
        performed_by: user.id,
        old_values: { is_tester: !isTester },
        new_values: { is_tester: !!isTester },
      })
    } catch (auditErr) {
      console.warn('[toggle-tester route] No se pudo guardar audit log:', auditErr)
    }

    try {
      revalidatePath('/admin')
      revalidatePath('/admin/users')
      revalidatePath('/owner')
      revalidatePath('/owner/dashboard')
      revalidatePath('/owner/appointments')
      revalidatePath('/owner/appointments/book')
      revalidatePath('/owner/facturas')
      revalidatePath('/owner/store')
      revalidatePath('/vet/dashboard')
      revalidatePath('/vet/appointments')
      revalidatePath('/vet/facturacion')
      revalidatePath('/directorio')
    } catch {
      // Ignore cache errors in standalone or test environments
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Error interno'
    return NextResponse.json({ error: errMsg }, { status: 500 })
  }
}
