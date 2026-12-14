import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { CANONICAL_PLANS } from '@/services/plans/plan-permissions.service'

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()
    const { data: profile } = await admin.from('profiles').select('role').eq('user_id', user.id).single()
    if (profile?.role !== 'superadmin') return NextResponse.json({ error: 'No autorizado' }, { status: 403 })

    const { data: plansData, error } = await admin
      .from('user_plans')
      .select('*')
      .order('sort_order', { ascending: true })

    if (error) throw error

    let plans = plansData

    // Si la tabla no tiene planes aún, sembrar automáticamente los 3 planes canónicos
    if (!plans || plans.length === 0) {
      const { data: seededPlans, error: seedErr } = await admin
        .from('user_plans')
        .insert(CANONICAL_PLANS)
        .select()

      if (!seedErr && seededPlans) {
        plans = seededPlans
      }
    }

    return NextResponse.json({ plans: plans || [] })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al obtener los planes'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()
    const { data: profile } = await admin.from('profiles').select('role').eq('user_id', user.id).single()
    if (profile?.role !== 'superadmin') return NextResponse.json({ error: 'No autorizado' }, { status: 403 })

    const body = await req.json().catch(() => ({}))
    const {
      name,
      price_per_seat,
      features,
      permissions,
      is_active,
      sort_order,
      platform,
      product_id,
      billing_provider,
      currency,
      interval,
    } = body

    if (!name || typeof name !== 'string') {
      return NextResponse.json({ error: 'El nombre del plan es obligatorio' }, { status: 400 })
    }

    const { data: newPlan, error } = await admin
      .from('user_plans')
      .insert({
        name: name.trim(),
        price_per_seat: Number(price_per_seat) || 0,
        features: Array.isArray(features) ? features : [],
        permissions: permissions && typeof permissions === 'object' ? permissions : {},
        is_active: is_active ?? true,
        sort_order: Number(sort_order) || 0,
        platform: platform || 'web',
        product_id: product_id ? String(product_id).trim() : null,
        billing_provider: billing_provider || 'stripe',
        currency: currency || 'EUR',
        interval: interval || 'monthly',
      })
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ success: true, plan: newPlan })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al crear el plan'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PUT(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()
    const { data: profile } = await admin.from('profiles').select('role').eq('user_id', user.id).single()
    if (profile?.role !== 'superadmin') return NextResponse.json({ error: 'No autorizado' }, { status: 403 })

    const body = await req.json().catch(() => ({}))
    const {
      id,
      name,
      price_per_seat,
      features,
      permissions,
      is_active,
      sort_order,
      platform,
      product_id,
      billing_provider,
      currency,
      interval,
    } = body

    if (!id) {
      return NextResponse.json({ error: 'El ID del plan es obligatorio' }, { status: 400 })
    }

    const updatePayload: Record<string, unknown> = {}
    if (name !== undefined) updatePayload.name = name.trim()
    if (price_per_seat !== undefined) updatePayload.price_per_seat = Number(price_per_seat) || 0
    if (features !== undefined) updatePayload.features = Array.isArray(features) ? features : []
    if (permissions !== undefined) updatePayload.permissions = permissions
    if (is_active !== undefined) updatePayload.is_active = Boolean(is_active)
    if (sort_order !== undefined) updatePayload.sort_order = Number(sort_order) || 0
    if (platform !== undefined) updatePayload.platform = platform
    if (product_id !== undefined) updatePayload.product_id = product_id ? String(product_id).trim() : null
    if (billing_provider !== undefined) updatePayload.billing_provider = billing_provider
    if (currency !== undefined) updatePayload.currency = currency
    if (interval !== undefined) updatePayload.interval = interval

    const { data: updatedPlan, error } = await admin
      .from('user_plans')
      .update(updatePayload)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ success: true, plan: updatedPlan })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al actualizar el plan'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()
    const { data: profile } = await admin.from('profiles').select('role').eq('user_id', user.id).single()
    if (profile?.role !== 'superadmin') return NextResponse.json({ error: 'No autorizado' }, { status: 403 })

    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'ID de plan no especificado' }, { status: 400 })
    }

    const { error } = await admin
      .from('user_plans')
      .delete()
      .eq('id', id)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al eliminar el plan'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
