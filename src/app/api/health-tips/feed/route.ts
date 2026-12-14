import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const species = searchParams.get('species')
  const category = searchParams.get('category')
  const limit = Math.min(20, Math.max(1, Number(searchParams.get('limit')) || 10))

  const admin = createAdminClient()
  let query = admin
    .from('health_tips_cms')
    .select('id, title, content, category, target_species, tags, created_at, published_at')
    .eq('status', 'published')
    .order('published_at', { ascending: false })
    .limit(limit)

  if (category) {
    query = query.eq('category', category)
  }

  if (species && species !== 'all') {
    query = query.in('target_species', [species, 'all'])
  }

  const { data: tips, error } = await query

  if (error) {
    console.error('[api/health-tips/feed] Error:', error.message)
    return NextResponse.json({ error: 'Error al consultar tips' }, { status: 500 })
  }

  // Fallback determinista si aún no hay tips publicados en base de datos
  if (!tips || tips.length === 0) {
    const fallbackTips = [
      {
        id: 'fallback_tip_1',
        title: 'Hidratación constante',
        content: 'Asegura que tu mascota tenga acceso a agua fresca y limpia en todo momento, especialmente en días calurosos.',
        category: 'salud',
        target_species: 'all',
        tags: ['agua', 'bienestar'],
        created_at: new Date().toISOString(),
        published_at: new Date().toISOString(),
      },
      {
        id: 'fallback_tip_2',
        title: 'Cepillado preventivo',
        content: 'El cepillado regular remueve pelo muerto y permite revisar su piel ante posibles pulgas, garrapatas o lesiones.',
        category: 'higiene',
        target_species: 'all',
        tags: ['cepillado', 'piel'],
        created_at: new Date().toISOString(),
        published_at: new Date().toISOString(),
      },
      {
        id: 'fallback_tip_3',
        title: 'Control de porciones',
        content: 'Pesar las porciones diarias previene el sobrepeso y protege las articulaciones de tu mascota a largo plazo.',
        category: 'nutricion',
        target_species: 'all',
        tags: ['peso', 'comida'],
        created_at: new Date().toISOString(),
        published_at: new Date().toISOString(),
      }
    ]
    return NextResponse.json({ tips: fallbackTips, is_fallback: true })
  }

  return NextResponse.json({ tips })
}
