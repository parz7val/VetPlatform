import { createAdminClient } from '@/lib/supabase/admin'
import type { PromoBanner } from '@/types'

export const DEFAULT_PROMO_BANNERS: PromoBanner[] = [
  {
    id: 'banner-plan-salud',
    title: 'Plan de Salud',
    subtitle: 'Cuida de su salud todo el año con ventajas exclusivas.',
    tag: 'NUEVO',
    ctaText: 'Contratar Plan',
    ctaUrl: '/owner/plans',
    imageUrl: 'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=400&q=80',
    isActive: true,
    bgGradient: 'from-red-50/70 via-red-50/40 to-amber-50/30',
    iconName: 'Shield',
    placementLocation: 'dashboard_owner',
    orderIndex: 1,
    viewsCount: 0,
    clicksCount: 0,
  },
  {
    id: 'banner-antiparasitarios',
    title: 'Descuentos en Antiparasitarios',
    subtitle: 'Protege a tu mascota contra pulgas y garrapatas con hasta 25% OFF.',
    tag: 'OFERTA',
    ctaText: 'Ver Productos',
    ctaUrl: '/owner/store',
    imageUrl: 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?auto=format&fit=crop&w=400&q=80',
    isActive: true,
    bgGradient: 'from-blue-50/70 via-blue-50/40 to-indigo-50/30',
    iconName: 'Sparkles',
    placementLocation: 'store_header',
    orderIndex: 2,
    viewsCount: 0,
    clicksCount: 0,
  },
  {
    id: 'banner-chequeo-preventivo',
    title: 'Chequeo Preventivo Anual',
    subtitle: 'Agenda una consulta de revisión completa con nuestros veterinarios.',
    tag: 'SALUD',
    ctaText: 'Pedir Cita',
    ctaUrl: '/owner/appointments',
    imageUrl: 'https://images.unsplash.com/photo-1537151608828-ea2b11777ee8?auto=format&fit=crop&w=400&q=80',
    isActive: true,
    bgGradient: 'from-emerald-50/70 via-emerald-50/40 to-teal-50/30',
    iconName: 'Heart',
    placementLocation: 'pet_health_card',
    orderIndex: 3,
    viewsCount: 0,
    clicksCount: 0,
  },
]

let memoryBanners: PromoBanner[] = [...DEFAULT_PROMO_BANNERS]

export async function getActivePromoBanners(placementLocation?: string): Promise<PromoBanner[]> {
  try {
    const admin = createAdminClient()
    let query = admin
      .from('promo_banners')
      .select('*')
      .eq('is_active', true)

    if (placementLocation) {
      query = query.eq('placement_location', placementLocation)
    }

    const { data, error } = await query.order('order_index', { ascending: true })

    if (error || !data || data.length === 0) {
      return memoryBanners.filter(b => b.isActive && (!placementLocation || b.placementLocation === placementLocation))
    }

    return data.map(b => ({
      id: b.id,
      title: b.title,
      subtitle: b.subtitle,
      tag: b.tag,
      ctaText: b.cta_text || b.ctaText,
      ctaUrl: (b.id === 'banner-plan-salud' && (b.cta_url === '/owner/appointments' || !b.cta_url))
        ? '/owner/plans'
        : (b.cta_url || b.ctaUrl),
      imageUrl: b.image_url || b.imageUrl,
      isActive: b.is_active ?? b.isActive,
      bgGradient: b.bg_gradient || b.bgGradient,
      iconName: b.icon_name || b.iconName,
      placementLocation: b.placement_location || b.placementLocation,
      orderIndex: b.order_index ?? b.orderIndex,
      viewsCount: b.views_count ?? b.viewsCount ?? 0,
      clicksCount: b.clicks_count ?? b.clicksCount ?? 0,
    }))
  } catch (err: any) {
    console.error('[MarketingBannersService] Error fetching active banners:', err?.message || err)
    return memoryBanners.filter(b => b.isActive && (!placementLocation || b.placementLocation === placementLocation))
  }
}

export async function getAllPromoBanners(): Promise<PromoBanner[]> {
  try {
    const admin = createAdminClient()
    const { data, error } = await admin
      .from('promo_banners')
      .select('*')
      .order('order_index', { ascending: true })

    if (error || !data || data.length === 0) {
      return memoryBanners
    }

    return data.map(b => ({
      id: b.id,
      title: b.title,
      subtitle: b.subtitle,
      tag: b.tag,
      ctaText: b.cta_text || b.ctaText,
      ctaUrl: (b.id === 'banner-plan-salud' && (b.cta_url === '/owner/appointments' || !b.cta_url))
        ? '/owner/plans'
        : (b.cta_url || b.ctaUrl),
      imageUrl: b.image_url || b.imageUrl,
      isActive: b.is_active ?? b.isActive,
      bgGradient: b.bg_gradient || b.bgGradient,
      iconName: b.icon_name || b.iconName,
      placementLocation: b.placement_location || b.placementLocation,
      orderIndex: b.order_index ?? b.orderIndex,
      viewsCount: b.views_count ?? b.viewsCount ?? 0,
      clicksCount: b.clicks_count ?? b.clicksCount ?? 0,
    }))
  } catch (err: any) {
    console.error('[MarketingBannersService] Error fetching all banners:', err?.message || err)
    return memoryBanners
  }
}

export async function trackBannerEvent(bannerId: string, action: 'view' | 'click'): Promise<boolean> {
  const banner = memoryBanners.find(b => b.id === bannerId)
  if (banner) {
    if (action === 'view') banner.viewsCount = (banner.viewsCount || 0) + 1
    if (action === 'click') banner.clicksCount = (banner.clicksCount || 0) + 1
  }

  try {
    const admin = createAdminClient()
    const { error: rpcError } = await admin.rpc('increment_banner_metric', {
      p_banner_id: bannerId,
      p_metric_type: action,
    })

    if (rpcError) {
      console.warn(`[MarketingBannersService] RPC increment_banner_metric warning (${rpcError.message}), falling back to direct update.`)
      const column = action === 'view' ? 'views_count' : 'clicks_count'
      const currentVal = banner ? (action === 'view' ? banner.viewsCount : banner.clicksCount) : 1
      await admin.from('promo_banners').update({ [column]: currentVal }).eq('id', bannerId)
    }

    return true
  } catch (err: any) {
    console.error(`[MarketingBannersService] Error tracking ${action} for banner ${bannerId}:`, err?.message || err)
    return false
  }
}

export async function createPromoBanner(data: Partial<PromoBanner>): Promise<PromoBanner> {
  const newBanner: PromoBanner = {
    id: `banner-${Date.now()}`,
    title: data.title || 'Nuevo Banner Promocional',
    subtitle: data.subtitle || 'Descripción de la promoción...',
    tag: data.tag || 'PROMO',
    ctaText: data.ctaText || 'Ver Más',
    ctaUrl: data.ctaUrl || '/marketplace',
    imageUrl: data.imageUrl || 'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=400&q=80',
    isActive: data.isActive ?? true,
    bgGradient: data.bgGradient || 'from-red-50/70 via-red-50/40 to-amber-50/30',
    iconName: data.iconName || 'Shield',
    placementLocation: data.placementLocation || 'dashboard_owner',
    orderIndex: memoryBanners.length + 1,
    viewsCount: 0,
    clicksCount: 0,
    createdAt: new Date().toISOString(),
  }

  try {
    const admin = createAdminClient()
    const { data: inserted, error } = await admin
      .from('promo_banners')
      .insert({
        id: newBanner.id,
        title: newBanner.title,
        subtitle: newBanner.subtitle,
        tag: newBanner.tag,
        cta_text: newBanner.ctaText,
        cta_url: newBanner.ctaUrl,
        image_url: newBanner.imageUrl,
        is_active: newBanner.isActive,
        bg_gradient: newBanner.bgGradient,
        icon_name: newBanner.iconName,
        placement_location: newBanner.placementLocation,
        order_index: newBanner.orderIndex,
        views_count: 0,
        clicks_count: 0,
      })
      .select()
      .single()

    if (error) {
      console.warn('[MarketingBannersService] DB insert warning, using memory fallback:', error.message)
      memoryBanners.push(newBanner)
      return newBanner
    }

    const banner: PromoBanner = {
      id: inserted.id,
      title: inserted.title,
      subtitle: inserted.subtitle,
      tag: inserted.tag,
      ctaText: inserted.cta_text,
      ctaUrl: inserted.cta_url,
      imageUrl: inserted.image_url,
      isActive: inserted.is_active,
      bgGradient: inserted.bg_gradient,
      iconName: inserted.icon_name,
      placementLocation: inserted.placement_location,
      orderIndex: inserted.order_index,
      viewsCount: inserted.views_count ?? 0,
      clicksCount: inserted.clicks_count ?? 0,
    }
    memoryBanners.push(banner)
    return banner
  } catch (err: any) {
    console.error('[MarketingBannersService] Error creating banner:', err?.message || err)
    memoryBanners.push(newBanner)
    return newBanner
  }
}

export async function updatePromoBanner(id: string, updates: Partial<PromoBanner>): Promise<PromoBanner | null> {
  const index = memoryBanners.findIndex(b => b.id === id)
  if (index !== -1) {
    memoryBanners[index] = { ...memoryBanners[index], ...updates }
  }

  try {
    const admin = createAdminClient()
    const dbUpdates: Record<string, any> = {}
    if (updates.title !== undefined) dbUpdates.title = updates.title
    if (updates.subtitle !== undefined) dbUpdates.subtitle = updates.subtitle
    if (updates.tag !== undefined) dbUpdates.tag = updates.tag
    if (updates.ctaText !== undefined) dbUpdates.cta_text = updates.ctaText
    if (updates.ctaUrl !== undefined) dbUpdates.cta_url = updates.ctaUrl
    if (updates.imageUrl !== undefined) dbUpdates.image_url = updates.imageUrl
    if (updates.isActive !== undefined) dbUpdates.is_active = updates.isActive
    if (updates.bgGradient !== undefined) dbUpdates.bg_gradient = updates.bgGradient
    if (updates.placementLocation !== undefined) dbUpdates.placement_location = updates.placementLocation

    await admin.from('promo_banners').update(dbUpdates).eq('id', id)
  } catch (err: any) {
    console.error('[MarketingBannersService] Error updating banner:', err?.message || err)
  }

  return memoryBanners.find(b => b.id === id) || null
}

export async function deletePromoBanner(id: string): Promise<boolean> {
  memoryBanners = memoryBanners.filter(b => b.id !== id)
  try {
    const admin = createAdminClient()
    await admin.from('promo_banners').delete().eq('id', id)
  } catch (err: any) {
    console.error('[MarketingBannersService] Error deleting banner:', err?.message || err)
  }
  return true
}
