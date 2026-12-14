import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()
    const { data: settings } = await admin
      .from('video_provider_settings')
      .select('provider')
      .limit(1)
      .maybeSingle()

    const provider = settings?.provider || 'webrtc'
    return NextResponse.json({ provider })
  } catch (err) {
    console.error('[GET /api/video/provider] Error:', err)
    return NextResponse.json({ provider: 'webrtc' })
  }
}
