import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { generateHealthTipsWithAI, publishHealthTip, archiveHealthTip } from '@/services/health-tips/health-tips.service'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles').select('role').eq('user_id', user.id).single()
  if (profile?.role !== 'superadmin') return NextResponse.json({ error: 'Permisos insuficientes' }, { status: 403 })

  try {
    const body = await req.json()
    const { action } = body

    if (action === 'generate') {
      const { category, targetSpecies, count } = body
      const generated = await generateHealthTipsWithAI({
        category: category || 'prevencion',
        targetSpecies: targetSpecies || 'all',
        count: count || 3,
        adminUserId: user.id,
      })
      return NextResponse.json({ success: true, tips: generated })
    }

    if (action === 'publish') {
      const { tipId } = body
      const ok = await publishHealthTip(tipId)
      return NextResponse.json({ success: ok })
    }

    if (action === 'archive') {
      const { tipId } = body
      const ok = await archiveHealthTip(tipId)
      return NextResponse.json({ success: ok })
    }

    if (action === 'update') {
      const { tipId, title, content, category, targetSpecies, tags } = body
      const cleanTitle = (title || '').replace(/<[^>]*>?/gm, '').trim().slice(0, 100)
      const cleanContent = (content || '').replace(/<[^>]*>?/gm, '').trim().slice(0, 500)
      const validCategories = ['higiene', 'nutricion', 'salud', 'prevencion', 'alergias', 'bienestar']
      const validSpecies = ['all', 'dog', 'cat', 'bird', 'rabbit', 'other']

      const cleanCat = validCategories.includes(category) ? category : 'prevencion'
      const cleanSpec = validSpecies.includes(targetSpecies) ? targetSpecies : 'all'

      const { error } = await admin
        .from('health_tips_cms')
        .update({
          title: cleanTitle,
          content: cleanContent,
          category: cleanCat,
          target_species: cleanSpec,
          tags: Array.isArray(tags) ? tags.map((t: any) => String(t).slice(0, 30)) : [],
        })
        .eq('id', tipId)

      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Acción inválida' }, { status: 400 })
  } catch (err: any) {
    console.error('[api/admin/health-tips] Error:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
