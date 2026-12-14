import { createAdminClient } from '@/lib/supabase/admin'
import {
  type UserPlanData,
  type PlanPermissions,
  CANONICAL_PLANS,
  DEFAULT_BASIC_PERMISSIONS,
} from '@/services/plans/plan-permissions.service'

export interface OwnerPlanOverview {
  currentPlan: {
    id: string | null
    name: string
    price: number
    permissions: PlanPermissions
    isDefault: boolean
  }
  activePetsCount: number
  availablePlans: UserPlanData[]
}

export async function getOwnerPlanOverview(profileId: string): Promise<OwnerPlanOverview> {
  const admin = createAdminClient()
  try {
    // 1. Obtener perfil con user_plan_id
    const { data: profile, error: profileErr } = await admin
      .from('profiles')
      .select('id, user_plan_id')
      .eq('id', profileId)
      .single()

    if (profileErr) {
      console.error('[OwnerPlansService] Error fetching profile:', profileErr.message)
    }

    // 2. Obtener conteo de mascotas activas
    const { count: petsCount, error: petsErr } = await admin
      .from('pets')
      .select('id', { count: 'exact', head: true })
      .eq('owner_id', profileId)
      .eq('is_active', true)

    if (petsErr) {
      console.error('[OwnerPlansService] Error counting pets:', petsErr.message)
    }

    // 3. Obtener planes disponibles de la base de datos
    const { data: dbPlans, error: plansErr } = await admin
      .from('user_plans')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })

    let plans = dbPlans

    if (plansErr) {
      console.error('[OwnerPlansService] Error fetching user_plans:', plansErr.message)
    }

    // Auto-sembrar si la tabla está vacía
    if (!plans || plans.length === 0) {
      const { data: seeded, error: seedErr } = await admin
        .from('user_plans')
        .insert(CANONICAL_PLANS)
        .select()

      if (!seedErr && seeded) {
        plans = seeded
      } else {
        if (seedErr) console.error('[OwnerPlansService] Error seeding canonical plans:', seedErr.message)
        plans = []
      }
    }

    // Deduplicar planes por nombre para asegurar que solo se devuelvan los 3 planes canónicos únicos
    const uniquePlansMap = new Map<string, UserPlanData>()
    for (const rawPlan of plans || []) {
      const planItem: UserPlanData = {
        id: rawPlan.id,
        name: rawPlan.name,
        price_per_seat: Number(rawPlan.price_per_seat) || 0,
        features: Array.isArray(rawPlan.features) ? rawPlan.features : [],
        permissions: {
          ...DEFAULT_BASIC_PERMISSIONS,
          ...(rawPlan.permissions || {}),
        },
        is_active: rawPlan.is_active ?? true,
        sort_order: rawPlan.sort_order ?? 0,
      }
      const normKey = planItem.name.trim().toLowerCase()
      if (!uniquePlansMap.has(normKey)) {
        uniquePlansMap.set(normKey, planItem)
      }
    }
    const availablePlans: UserPlanData[] = Array.from(uniquePlansMap.values())

    // 4. Identificar el plan actual del usuario
    let currentPlanData = availablePlans.find(p => p.id === profile?.user_plan_id)
    const isDefault = !profile?.user_plan_id || !currentPlanData

    if (!currentPlanData) {
      currentPlanData = availablePlans.find(p => p.price_per_seat === 0) || availablePlans[0]
    }

    return {
      currentPlan: {
        id: profile?.user_plan_id || currentPlanData?.id || null,
        name: currentPlanData?.name || 'Plan Básico / Starter',
        price: currentPlanData?.price_per_seat ?? 0,
        permissions: currentPlanData?.permissions || DEFAULT_BASIC_PERMISSIONS,
        isDefault,
      },
      activePetsCount: petsCount ?? 0,
      availablePlans,
    }
  } catch (err: any) {
    console.error('[OwnerPlansService] getOwnerPlanOverview Error:', err?.message || err)
    return {
      currentPlan: {
        id: null,
        name: 'Plan Básico / Starter',
        price: 0,
        permissions: DEFAULT_BASIC_PERMISSIONS,
        isDefault: true,
      },
      activePetsCount: 0,
      availablePlans: [],
    }
  }
}

export function calculatePlanPrice(
  plan: { price_per_seat: number },
  billingPeriod: 'monthly' | 'annual'
): number {
  const base = Number(plan.price_per_seat) || 0
  if (base <= 0) return 0
  if (billingPeriod === 'annual') {
    // 20% de descuento en pago anual adelantado
    return Math.round(base * 12 * 0.8 * 100) / 100
  }
  return Math.round(base * 100) / 100
}

export interface PlanPaymentIntentResult {
  success: boolean
  isFree?: boolean
  clientSecret?: string
  paymentIntentId?: string
  total?: number
  currency?: string
  billingPeriod?: 'monthly' | 'annual'
  isTester?: boolean
  error?: string
}

export interface PlanPaymentConfirmResult {
  success: boolean
  updatedPlan?: UserPlanData
  isTesterBypass?: boolean
  error?: string
}

/**
 * Fase 1: Prepara la sesión de pago para el plan de salud.
 * Si el plan es gratuito (0€), no crea PaymentIntent en Stripe.
 * Si es de pago, inicializa Stripe PaymentIntent con dynamic payment methods.
 */
export async function createPlanPaymentIntent(
  profileId: string,
  planId: string,
  billingPeriod: 'monthly' | 'annual' = 'monthly'
): Promise<PlanPaymentIntentResult> {
  const admin = createAdminClient()
  try {
    // 1. Obtener perfil del tutor para validar tester y rol
    const { data: profile, error: profErr } = await admin
      .from('profiles')
      .select('id, is_tester, role')
      .eq('id', profileId)
      .single()

    if (profErr || !profile) {
      console.error('[OwnerPlansService] Profile not found:', profErr?.message)
      return { success: false, error: 'Perfil de usuario no encontrado' }
    }

    const isTester = profile.is_tester === true || profile.role === 'superadmin'

    // 2. Obtener plan solicitado
    const { data: targetPlan, error: planErr } = await admin
      .from('user_plans')
      .select('*')
      .eq('id', planId)
      .eq('is_active', true)
      .single()

    if (planErr || !targetPlan) {
      console.error('[OwnerPlansService] Target plan not found:', planErr?.message)
      return { success: false, error: 'El plan seleccionado no existe o no está activo' }
    }

    const total = calculatePlanPrice(targetPlan, billingPeriod)

    // Si es gratuito, no requiere pasarela
    if (total === 0) {
      return {
        success: true,
        isFree: true,
        total: 0,
        currency: 'eur',
        billingPeriod,
        isTester,
      }
    }

    // 3. Crear PaymentIntent en Stripe con Dynamic Payment Methods
    const { getStripeClient } = await import('@/lib/stripe')
    let stripe
    try {
      stripe = getStripeClient()
    } catch (stripeInitErr: unknown) {
      const msg = stripeInitErr instanceof Error ? stripeInitErr.message : String(stripeInitErr)
      console.error('[OwnerPlansService] Stripe initialization error:', msg)
      return { success: false, error: 'La pasarela de pago no se encuentra configurada en el servidor' }
    }

    const amountInCents = Math.round(total * 100)
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountInCents,
      currency: 'eur',
      automatic_payment_methods: { enabled: true },
      metadata: {
        type: 'user_plan',
        profile_id: profileId,
        plan_id: targetPlan.id,
        plan_name: targetPlan.name,
        billing_period: billingPeriod,
      },
    })

    if (!paymentIntent.client_secret) {
      console.error('[OwnerPlansService] PaymentIntent created without client_secret')
      return { success: false, error: 'Error al inicializar la pasarela de pago' }
    }

    return {
      success: true,
      isFree: false,
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      total,
      currency: 'eur',
      billingPeriod,
      isTester,
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[OwnerPlansService] createPlanPaymentIntent Error:', msg)
    return { success: false, error: 'Error interno al preparar la sesión de pago' }
  }
}

/**
 * Fase 2: Confirma y activa la suscripción al plan de salud.
 * Valida si el pago fue verificado por Stripe o si se invocó un tester bypass autorizado.
 */
export async function confirmPlanPayment(
  profileId: string,
  planId?: string,
  billingPeriod: 'monthly' | 'annual' = 'monthly',
  paymentIntentId?: string,
  isTesterBypass?: boolean
): Promise<PlanPaymentConfirmResult> {
  const admin = createAdminClient()
  try {
    // 1. Obtener perfil
    const { data: profile, error: profErr } = await admin
      .from('profiles')
      .select('id, is_tester, role, user_plan_id')
      .eq('id', profileId)
      .single()

    if (profErr || !profile) {
      return { success: false, error: 'Perfil no encontrado' }
    }

    const isTester = profile.is_tester === true || profile.role === 'superadmin'

    let targetPlanId = planId
    let targetBillingPeriod = billingPeriod
    let preloadedIntent: any = null

    // Si retorna de 3D Secure con solo paymentIntentId, inferir planId de los metadatos
    if (!targetPlanId && paymentIntentId) {
      try {
        const { getStripeClient } = await import('@/lib/stripe')
        const stripe = getStripeClient()
        preloadedIntent = await stripe.paymentIntents.retrieve(paymentIntentId)
        targetPlanId = preloadedIntent.metadata?.plan_id
        if (preloadedIntent.metadata?.billing_period) {
          targetBillingPeriod = preloadedIntent.metadata.billing_period as 'monthly' | 'annual'
        }
      } catch (stripeErr: unknown) {
        console.error('[OwnerPlansService] Error retrieving PaymentIntent for plan resolution:', stripeErr)
      }
    }

    if (!targetPlanId) {
      return { success: false, error: 'El ID del plan es obligatorio para confirmar la suscripción' }
    }

    // 2. Obtener y validar plan destino
    const { data: targetPlan, error: planErr } = await admin
      .from('user_plans')
      .select('*')
      .eq('id', targetPlanId)
      .eq('is_active', true)
      .single()

    if (planErr || !targetPlan) {
      return { success: false, error: 'El plan seleccionado no existe o no está activo' }
    }

    const total = calculatePlanPrice(targetPlan, targetBillingPeriod)

    // A. Plan Gratuito (Starter / 0€)
    if (total === 0) {
      const updateResult = await updateOwnerPlan(profileId, targetPlanId)
      return {
        success: updateResult.success,
        error: updateResult.error,
        updatedPlan: updateResult.updatedPlan,
      }
    }

    // B. Tester Bypass
    if (isTesterBypass) {
      if (!isTester) {
        console.error(`[SECURITY AUDIT] Intento no autorizado de bypass de pago de plan por usuario ${profileId}`)
        return {
          success: false,
          error: 'Método no autorizado. El bypass de pago está reservado exclusivamente a cuentas tester autorizadas.',
        }
      }

      const updateResult = await updateOwnerPlan(profileId, targetPlanId)
      return {
        success: updateResult.success,
        error: updateResult.error,
        updatedPlan: updateResult.updatedPlan,
        isTesterBypass: true,
      }
    }

    // C. Pago Real mediante Stripe
    if (!paymentIntentId) {
      return { success: false, error: 'Se requiere el identificador de la transacción bancaria' }
    }

    const { getStripeClient } = await import('@/lib/stripe')
    const stripe = getStripeClient()
    const paymentIntent = preloadedIntent || (await stripe.paymentIntents.retrieve(paymentIntentId))

    if (paymentIntent.status !== 'succeeded') {
      return {
        success: false,
        error: `El pago no ha sido confirmado por la entidad bancaria (estado: ${paymentIntent.status})`,
      }
    }

    // Verificar correspondencia estricta de metadatos (Anti-Tampering)
    const meta = paymentIntent.metadata || {}
    if (meta.profile_id !== profileId || meta.plan_id !== targetPlanId) {
      console.error('[SECURITY AUDIT] Discrepancia de metadatos en PaymentIntent:', {
        meta,
        profileId,
        targetPlanId,
      })
      return { success: false, error: 'Inconsistencia de seguridad en los datos de la transacción' }
    }

    const updateResult = await updateOwnerPlan(profileId, targetPlanId)
    return {
      success: updateResult.success,
      error: updateResult.error,
      updatedPlan: updateResult.updatedPlan,
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[OwnerPlansService] confirmPlanPayment Error:', msg)
    return { success: false, error: 'Error interno al confirmar el pago del plan' }
  }
}

export async function updateOwnerPlan(
  profileId: string,
  targetPlanId: string
): Promise<{ success: boolean; error?: string; updatedPlan?: UserPlanData }> {
  const admin = createAdminClient()
  try {
    // 1. Validar que el plan destino exista y esté activo
    const { data: targetPlan, error: planErr } = await admin
      .from('user_plans')
      .select('*')
      .eq('id', targetPlanId)
      .eq('is_active', true)
      .single()

    if (planErr || !targetPlan) {
      console.error('[OwnerPlansService] Target plan not found:', planErr?.message)
      return { success: false, error: 'El plan seleccionado no existe o no está disponible' }
    }

    // 2. Actualizar el perfil del tutor con verificación anti-BOLA
    const { error: updateErr } = await admin
      .from('profiles')
      .update({ user_plan_id: targetPlanId })
      .eq('id', profileId)

    if (updateErr) {
      console.error('[OwnerPlansService] Error updating profile plan:', updateErr.message)
      return { success: false, error: 'No se pudo actualizar el plan. Intenta de nuevo.' }
    }

    return {
      success: true,
      updatedPlan: {
        id: targetPlan.id,
        name: targetPlan.name,
        price_per_seat: Number(targetPlan.price_per_seat) || 0,
        features: targetPlan.features || [],
        permissions: {
          ...DEFAULT_BASIC_PERMISSIONS,
          ...(targetPlan.permissions || {}),
        },
        is_active: targetPlan.is_active,
        sort_order: targetPlan.sort_order,
      },
    }
  } catch (err: any) {
    console.error('[OwnerPlansService] updateOwnerPlan Error:', err?.message || err)
    return { success: false, error: 'Error interno del servidor al procesar el plan' }
  }
}
