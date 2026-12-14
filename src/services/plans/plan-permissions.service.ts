import { createAdminClient } from '@/lib/supabase/admin'

export interface PlanPermissions {
  max_pets: number
  telemedicine_calls: number
  ai_assistant: boolean
  emergency_24_7: boolean
  store_discount_pct: number
  export_pdf: boolean
  automated_reminders: boolean
}

export interface UserPlanData {
  id: string
  name: string
  price_per_seat: number
  features: string[]
  permissions: PlanPermissions
  is_active: boolean
  sort_order: number
  platform?: 'web' | 'mobile_apk' | 'universal'
  product_id?: string
  billing_provider?: 'stripe' | 'revenuecat' | 'google_play' | 'internal'
  currency?: string
  interval?: 'monthly' | 'yearly' | 'lifetime'
}

export const DEFAULT_BASIC_PERMISSIONS: PlanPermissions = {
  max_pets: 1,
  telemedicine_calls: 0,
  ai_assistant: true,
  emergency_24_7: false,
  store_discount_pct: 0,
  export_pdf: false,
  automated_reminders: true,
}

export const CANONICAL_PLANS: Omit<UserPlanData, 'id'>[] = [
  {
    name: 'Plan Básico / Starter',
    price_per_seat: 0.00,
    platform: 'universal',
    billing_provider: 'internal',
    currency: 'EUR',
    interval: 'monthly',
    product_id: 'free_starter',
    features: [
      '1 Mascota registrada',
      'Historial clínico básico',
      'Recordatorios sanitarios por Push',
      'IA Asistente veterinario básico'
    ],
    permissions: {
      max_pets: 1,
      telemedicine_calls: 0,
      ai_assistant: true,
      emergency_24_7: false,
      store_discount_pct: 0,
      export_pdf: false,
      automated_reminders: true,
    },
    is_active: true,
    sort_order: 1,
  },
  {
    name: 'Plan Pro / Pet Care Familiar',
    price_per_seat: 9.99,
    platform: 'web',
    billing_provider: 'stripe',
    currency: 'EUR',
    interval: 'monthly',
    product_id: 'prod_stripe_petcare_pro',
    features: [
      'Hasta 3 Mascotas registradas',
      '2 Videoconsultas HD al mes incluidas',
      '5% Descuento en Tienda',
      'IA Asistente veterinario ilimitado',
      'Historial clínico descargable en PDF',
      'Recordatorios multicanal'
    ],
    permissions: {
      max_pets: 3,
      telemedicine_calls: 2,
      ai_assistant: true,
      emergency_24_7: false,
      store_discount_pct: 5,
      export_pdf: true,
      automated_reminders: true,
    },
    is_active: true,
    sort_order: 2,
  },
  {
    name: 'Plan Premium / Salud Total & Urgencias',
    price_per_seat: 19.99,
    platform: 'web',
    billing_provider: 'stripe',
    currency: 'EUR',
    interval: 'monthly',
    product_id: 'prod_stripe_salud_total',
    features: [
      'Mascotas ilimitadas',
      'Videoconsultas HD ilimitadas',
      'Línea de Urgencias 24/7 prioritaria',
      '15% Descuento en Tienda',
      'Pasaporte sanitario y analíticas completas',
      'Recordatorios multicanal (Push + WhatsApp)'
    ],
    permissions: {
      max_pets: 999,
      telemedicine_calls: 999,
      ai_assistant: true,
      emergency_24_7: true,
      store_discount_pct: 15,
      export_pdf: true,
      automated_reminders: true,
    },
    is_active: true,
    sort_order: 3,
  },
  {
    name: 'Plan Tutor Premium Mensual (APK Móvil)',
    price_per_seat: 4.99,
    platform: 'mobile_apk',
    billing_provider: 'revenuecat',
    currency: 'EUR',
    interval: 'monthly',
    product_id: 'vetplatform_tutor_monthly',
    features: [
      'Mascotas ilimitadas en APK Android',
      'Digitalización OCR ilimitada con IA',
      'Historial de peso y salud completo',
      'Conexión hardware BLE (hasta 5 chapas)',
      'Asistente de nutrición clínica y hábitos'
    ],
    permissions: {
      max_pets: 999,
      telemedicine_calls: 1,
      ai_assistant: true,
      emergency_24_7: false,
      store_discount_pct: 10,
      export_pdf: true,
      automated_reminders: true,
    },
    is_active: true,
    sort_order: 4,
  },
  {
    name: 'Plan Tutor Premium Anual (APK Móvil)',
    price_per_seat: 39.99,
    platform: 'mobile_apk',
    billing_provider: 'revenuecat',
    currency: 'EUR',
    interval: 'yearly',
    product_id: 'vetplatform_tutor_annual',
    features: [
      'Mascotas ilimitadas en APK Android',
      'Digitalización OCR ilimitada con IA',
      'Ahorro del 33% (equivalente a 3,33 €/mes)',
      'Conexión hardware BLE (hasta 5 chapas)',
      'Historial de peso, salud y alertas clínicas',
      'Soporte prioritario y acceso anual continuo'
    ],
    permissions: {
      max_pets: 999,
      telemedicine_calls: 2,
      ai_assistant: true,
      emergency_24_7: true,
      store_discount_pct: 15,
      export_pdf: true,
      automated_reminders: true,
    },
    is_active: true,
    sort_order: 5,
  }
]

/**
 * Obtener los permisos de un usuario según su plan activo de forma segura
 */
export async function getUserPlanPermissions(profileId: string): Promise<{
  planName: string
  permissions: PlanPermissions
  price: number
}> {
  const admin = createAdminClient()

  try {
    const { data: profile, error } = await admin
      .from('profiles')
      .select('id, user_id, user_plan_id')
      .eq('id', profileId)
      .single()

    if (error || !profile) {
      return {
        planName: 'Plan Básico (Gratuito)',
        permissions: DEFAULT_BASIC_PERMISSIONS,
        price: 0
      }
    }

    // Check for superadmin manual override or trial extension
    let effectivePlanId = profile.user_plan_id
    let customPerms: Partial<PlanPermissions> = {}

    if (profile.user_id) {
      const { data: override } = await admin
        .from('user_plan_overrides')
        .select('*')
        .eq('user_id', profile.user_id)
        .maybeSingle()

      if (override) {
        const isTrialExpired = override.trial_ends_at ? new Date(override.trial_ends_at) < new Date() : false
        if (!isTrialExpired && override.user_plan_id) {
          effectivePlanId = override.user_plan_id
        }
        if (override.custom_permissions && typeof override.custom_permissions === 'object') {
          customPerms = override.custom_permissions as Partial<PlanPermissions>
        }
      }
    }

    if (!effectivePlanId) {
      return {
        planName: 'Plan Básico (Gratuito)',
        permissions: { ...DEFAULT_BASIC_PERMISSIONS, ...customPerms },
        price: 0
      }
    }

    const { data: plan } = await admin
      .from('user_plans')
      .select('name, permissions, price_per_seat')
      .eq('id', effectivePlanId)
      .single()

    if (!plan) {
      return {
        planName: 'Plan Básico (Gratuito)',
        permissions: { ...DEFAULT_BASIC_PERMISSIONS, ...customPerms },
        price: 0
      }
    }

    const mergedPerms: PlanPermissions = {
      ...DEFAULT_BASIC_PERMISSIONS,
      ...(plan.permissions as Record<string, any> || {}),
      ...customPerms,
    }

    return {
      planName: plan.name,
      permissions: mergedPerms,
      price: Number(plan.price_per_seat) || 0
    }
  } catch (err) {
    console.error('[PlanPermissionsService] Error:', err)
    return {
      planName: 'Plan Básico (Gratuito)',
      permissions: DEFAULT_BASIC_PERMISSIONS,
      price: 0
    }
  }
}

/**
 * Verifica si un usuario puede registrar una mascota adicional según los límites de su plan
 */
export async function checkCanAddPet(profileId: string): Promise<{
  allowed: boolean
  currentCount: number
  maxAllowed: number
  upgradeRequired: boolean
}> {
  const admin = createAdminClient()
  const { permissions } = await getUserPlanPermissions(profileId)

  const { count: currentCount } = await admin
    .from('pets')
    .select('id', { count: 'exact', head: true })
    .eq('owner_id', profileId)
    .eq('is_active', true)

  const total = currentCount ?? 0
  const maxAllowed = permissions.max_pets

  const allowed = total < maxAllowed
  return {
    allowed,
    currentCount: total,
    maxAllowed,
    upgradeRequired: !allowed
  }
}
