import { NextRequest, NextResponse } from 'next/server'
import { getActivePromoBanners } from '@/services/marketingBanners.service'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    const location = req.nextUrl.searchParams.get('location') || undefined
    const banners = await getActivePromoBanners(location)
    return NextResponse.json(
      { banners },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
        },
      }
    )
  } catch (error: any) {
    console.error('[promo-banners] Route Error:', error?.message || error)
    return NextResponse.json({ error: 'Error al obtener banners promocionales' }, { status: 500 })
  }
}
