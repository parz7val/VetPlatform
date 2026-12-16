'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'

export async function deleteUserAccount(targetUserId: string) {
  try {
    // 1. Validar permisos del solicitante (debe ser superadmin)
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return { success: false, error: 'No autorizado' }
    }

    const adminClient = createAdminClient()
    
    const { data: profile } = await adminClient
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (profile?.role !== 'superadmin') {
      return { success: false, error: 'Permisos insuficientes' }
    }

    // 2. Proteger al propio administrador y a cualquier cuenta con rol superadmin
    if (user.id === targetUserId) {
      return { success: false, error: 'No puedes eliminar tu propia cuenta de administrador' }
    }

    if (!targetUserId || !/^[a-zA-Z0-9_-]+$/.test(targetUserId)) {
      return { success: false, error: 'ID de usuario inválido' }
    }

    const { data: targetProfile } = await adminClient
      .from('profiles')
      .select('role')
      .eq('user_id', targetUserId)
      .maybeSingle()

    if (targetProfile?.role === 'superadmin') {
      return { success: false, error: 'No se puede eliminar una cuenta con rol de superadministrador' }
    }

    // 3. Ejecutar borrado a nivel de Auth de Supabase
    const { error } = await adminClient.auth.admin.deleteUser(targetUserId)

    if (error) {
      console.error('[deleteUserAccount] Supabase Auth Delete Error:', error)
      return { 
        success: false, 
        error: 'Error al eliminar el usuario. Es posible que tenga registros críticos vinculados (citas, pagos) que impiden su borrado.' 
      }
    }

    revalidatePath('/admin/users')
    return { success: true }
    
  } catch (error: any) {
    console.error('[deleteUserAccount] Unexpected Error:', error)
    return { 
      success: false, 
      error: 'Ocurrió un error inesperado al intentar eliminar la cuenta.' 
    }
  }
}

export async function toggleUserTesterStatus(targetUserId: string, isTester: boolean) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return { success: false, error: 'No autorizado' }
    }

    const adminClient = createAdminClient()
    
    const { data: profile } = await adminClient
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (profile?.role !== 'superadmin') {
      return { success: false, error: 'Permisos insuficientes' }
    }

    if (!targetUserId || !/^[a-zA-Z0-9_-]+$/.test(targetUserId)) {
      return { success: false, error: 'ID de usuario inválido.' }
    }

    // 1. Localizar el perfil objetivo por user_id O por id (clave primaria)
    let targetProfile: any = null
    let findErr: any = null

    const profileQuery = adminClient
      .from('profiles')
      .select('id, user_id, is_tester')

    if (typeof profileQuery.or === 'function') {
      const orQuery = profileQuery.or(`user_id.eq.${targetUserId},id.eq.${targetUserId}`)
      const res = typeof orQuery.maybeSingle === 'function' ? await orQuery.maybeSingle() : await orQuery.single?.()
      targetProfile = res?.data
      findErr = res?.error
    } else {
      const eqQuery = profileQuery.eq('user_id', targetUserId)
      const res = typeof eqQuery.maybeSingle === 'function' ? await eqQuery.maybeSingle() : await eqQuery.single?.()
      targetProfile = res?.data
      findErr = res?.error
    }

    if (!targetProfile && !findErr) {
      const fallbackQuery = adminClient.from('profiles').select('id, user_id, is_tester').eq('id', targetUserId)
      const fallback = typeof fallbackQuery.maybeSingle === 'function' ? await fallbackQuery.maybeSingle() : await fallbackQuery.single?.()
      if (fallback?.data) {
        targetProfile = fallback.data
      }
    }

    if (findErr || !targetProfile) {
      console.error('[toggleUserTesterStatus] Perfil no encontrado para targetUserId:', targetUserId, findErr)
      return { success: false, error: 'Perfil de usuario no encontrado.' }
    }

    // 2. Actualizar profiles mediante su clave primaria id (o user_id/targetUserId como fallback)
    const targetPkField = targetProfile.id ? 'id' : 'user_id'
    const targetPkVal = targetProfile.id || targetProfile.user_id || targetUserId
    const { error: updateErr } = await adminClient
      .from('profiles')
      .update({ is_tester: isTester })
      .eq(targetPkField, targetPkVal)

    if (updateErr) {
      console.error('[toggleUserTesterStatus] Supabase Update Error:', updateErr)
      return { success: false, error: 'Error al actualizar el estado de tester.' }
    }

    // 3. Sincronizar metadatos en auth.users si tiene user_id vinculado
    if (targetProfile.user_id && adminClient.auth?.admin?.updateUserById) {
      try {
        await adminClient.auth.admin.updateUserById(targetProfile.user_id, {
          user_metadata: { is_tester: isTester },
          app_metadata: { is_tester: isTester },
        })
      } catch (authErr) {
        console.warn('[toggleUserTesterStatus] No se pudo actualizar metadatos en auth.users:', authErr)
      }
    }

    // 4. Registrar en audit_logs de forma tolerante a fallos
    try {
      await adminClient.from('audit_logs').insert({
        action: 'toggle_tester',
        target_user_id: targetProfile.user_id || targetProfile.id || targetUserId,
        performed_by: user.id,
        old_values: { is_tester: !isTester },
        new_values: { is_tester: isTester },
      })
    } catch (auditErr) {
      console.warn('[toggleUserTesterStatus] No se pudo guardar audit log:', auditErr)
    }

    // 5. Revalidar en tiempo real todas las rutas relevantes del sistema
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
      // Ignorar errores de revalidación en entornos de pruebas
    }

    return { success: true }

  } catch (error: any) {
    console.error('[toggleUserTesterStatus] Unexpected Error:', error)
    return { success: false, error: 'Ocurrió un error inesperado al actualizar el estado.' }
  }
}

export async function getUserAuditLogs(targetUserId: string) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return { success: false, error: 'No autorizado', logs: [] }
    }

    const adminClient = createAdminClient()
    
    const { data: profile } = await adminClient
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (profile?.role !== 'superadmin') {
      return { success: false, error: 'Permisos insuficientes', logs: [] }
    }

    const { data: logs, error } = await adminClient
      .from('audit_logs')
      .select('id, action, old_values, new_values, created_at, performed_by')
      .eq('target_user_id', targetUserId)
      .order('created_at', { ascending: false })
      .limit(20)

    if (error) {
      console.warn('[getUserAuditLogs] Fetch Error (tabla puede no estar migrada aún en DB remota):', error.message)
      return { success: true, logs: [] }
    }

    return { success: true, logs: logs ?? [] }

  } catch (error: any) {
    console.error('[getUserAuditLogs] Unexpected Error:', error)
    return { success: false, error: error.message, logs: [] }
  }
}

export async function getUserPlanAndAiData(targetUserId: string) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autorizado' }

    const adminClient = createAdminClient()
    const { data: profile } = await adminClient
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (profile?.role !== 'superadmin') {
      return { success: false, error: 'Permisos insuficientes' }
    }

    if (!targetUserId || !/^[a-zA-Z0-9_-]+$/.test(targetUserId)) {
      return { success: false, error: 'ID de usuario inválido' }
    }

    // Buscar perfil objetivo
    if (!targetUserId || !/^[a-zA-Z0-9_-]+$/.test(targetUserId)) {
      return { success: false, error: 'ID de usuario inválido' }
    }

    const { data: targetProfile } = await adminClient
      .from('profiles')
      .select('id, user_id, user_plan_id, full_name, email')
      .or(`user_id.eq.${targetUserId},id.eq.${targetUserId}`)
      .maybeSingle()

    const actualUserId = targetProfile?.user_id || targetUserId

    // Traer planes disponibles
    const { data: availablePlans } = await adminClient
      .from('user_plans')
      .select('id, name, price_per_seat, features, permissions, is_active')
      .order('sort_order', { ascending: true })

    // Traer overrides actuales
    const { data: override } = await adminClient
      .from('user_plan_overrides')
      .select('*')
      .eq('user_id', actualUserId)
      .maybeSingle()

    // Traer consumo de IA
    const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()
    const { data: aiLogs } = await adminClient
      .from('user_ai_usage')
      .select('tokens_total, cost_usd, feature, created_at')
      .eq('user_id', actualUserId)
      .gte('created_at', startOfMonth)

    const tokensUsed = (aiLogs || []).reduce((acc, row) => acc + (Number(row.tokens_total) || 0), 0)
    const ocrScans = (aiLogs || []).filter(r => r.feature === 'ocr_kibble').length
    const costUsd = (aiLogs || []).reduce((acc, row) => acc + (Number(row.cost_usd) || 0), 0)

    return {
      success: true,
      currentPlanId: targetProfile?.user_plan_id || null,
      availablePlans: availablePlans || [],
      override: override || null,
      aiStats: {
        tokensUsed,
        ocrScans,
        costUsd: Number(costUsd.toFixed(4)),
      }
    }
  } catch (error: any) {
    console.error('[getUserPlanAndAiData] Error:', error)
    return { success: false, error: error.message }
  }
}

export async function updateUserPlanAndAiQuota(
  targetUserId: string,
  payload: {
    planId: string | null
    trialEndsAt?: string | null
    monthlyTokenQuota?: number
    monthlyOcrQuota?: number
    isUnlimitedAi?: boolean
    overrideReason?: string
    customPermissions?: Record<string, any>
  }
) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autorizado' }

    const adminClient = createAdminClient()
    const { data: profile } = await adminClient
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (profile?.role !== 'superadmin') {
      return { success: false, error: 'Permisos insuficientes' }
    }

    if (!targetUserId || !/^[a-zA-Z0-9_-]+$/.test(targetUserId)) {
      return { success: false, error: 'ID de usuario inválido' }
    }

    const { data: targetProfile } = await adminClient
      .from('profiles')
      .select('id, user_id')
      .or(`user_id.eq.${targetUserId},id.eq.${targetUserId}`)
      .maybeSingle()

    const actualUserId = targetProfile?.user_id || targetUserId

    const cleanPlanId = payload.planId && typeof payload.planId === 'string' && payload.planId.trim() !== ''
      ? payload.planId.trim()
      : null

    let cleanTrialEndsAt: string | null = null
    if (payload.trialEndsAt && typeof payload.trialEndsAt === 'string' && payload.trialEndsAt.trim() !== '') {
      const parsedDate = new Date(payload.trialEndsAt)
      if (!isNaN(parsedDate.getTime())) {
        cleanTrialEndsAt = parsedDate.toISOString()
      }
    }

    const cleanTokenQuota = Math.max(0, Math.floor(Number(payload.monthlyTokenQuota) || 100000))
    const cleanOcrQuota = Math.max(0, Math.floor(Number(payload.monthlyOcrQuota) || 15))

    // 1. Actualizar user_plan_id en profiles (previene error de sintaxis UUID con string vacío)
    if (payload.planId !== undefined && targetProfile?.id) {
      await adminClient
        .from('profiles')
        .update({ user_plan_id: cleanPlanId })
        .eq('id', targetProfile.id)
    }

    // 2. Upsert user_plan_overrides
    const { error: overrideErr } = await adminClient
      .from('user_plan_overrides')
      .upsert({
        user_id: actualUserId,
        user_plan_id: cleanPlanId,
        trial_ends_at: cleanTrialEndsAt,
        monthly_token_quota: cleanTokenQuota,
        monthly_ocr_quota: cleanOcrQuota,
        is_unlimited_ai: Boolean(payload.isUnlimitedAi),
        override_reason: payload.overrideReason || 'Actualización administrativa desde panel superadmin',
        custom_permissions: payload.customPermissions || {},
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id' })

    if (overrideErr) {
      console.error('[updateUserPlanAndAiQuota] Override error:', overrideErr)
      return { success: false, error: overrideErr.message }
    }

    // 3. Registrar auditoría
    try {
      await adminClient.from('audit_logs').insert({
        action: 'update_user_plan_and_ai',
        target_user_id: actualUserId,
        performed_by: user.id,
        new_values: {
          plan_id: cleanPlanId,
          trial_ends_at: cleanTrialEndsAt,
          monthly_token_quota: cleanTokenQuota,
          monthly_ocr_quota: cleanOcrQuota,
          is_unlimited_ai: Boolean(payload.isUnlimitedAi),
        },
      })
    } catch {
      // Fail-safe si audit_logs no está presente
    }

    revalidatePath('/admin/users')
    revalidatePath('/admin/plans')
    return { success: true }
  } catch (error: any) {
    console.error('[updateUserPlanAndAiQuota] Error:', error)
    return { success: false, error: error.message }
  }
}
