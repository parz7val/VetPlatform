import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('id, role')
      .eq('user_id', user.id)
      .single()

    if (profile?.role !== 'superadmin') {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    const { data: settings, error } = await supabase
      .from('video_provider_settings')
      .select('provider, jitsi_server_url, turn_server_url')
      .limit(1)
      .maybeSingle()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    const provider = settings?.provider || 'webrtc'

    const result = {
      provider,
      jitsi_server_url: settings?.jitsi_server_url || '',
      turn_server_url: settings?.turn_server_url || ''
    }

    return NextResponse.json(result)
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error interno'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // Verify user is superadmin
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, role')
      .eq('user_id', user.id)
      .single()

    if (profile?.role !== 'superadmin') {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    const body = await req.json().catch(() => ({}))
    const { provider } = body
    let { jitsi_server_url, turn_server_url } = body

    if (!provider || !['webrtc', 'jitsi'].includes(provider)) {
      return NextResponse.json({ error: 'Proveedor inválido' }, { status: 400 })
    }

    // Normalizar y sanitizar URLs (remover barras finales y asegurar protocolo https://)
    if (jitsi_server_url && typeof jitsi_server_url === 'string') {
      jitsi_server_url = jitsi_server_url.trim().replace(/\/+$/, '')
      if (jitsi_server_url && !/^https?:\/\//i.test(jitsi_server_url)) {
        jitsi_server_url = `https://${jitsi_server_url}`
      }
    }

    if (turn_server_url && typeof turn_server_url === 'string') {
      turn_server_url = turn_server_url.trim().replace(/\/+$/, '')
    }

    // Fetch the single settings row
    const { data: settings } = await supabase
      .from('video_provider_settings')
      .select('id')
      .limit(1)
      .maybeSingle()

    let error;
    const payload: Record<string, unknown> = {
      provider,
      updated_at: new Date().toISOString(),
      updated_by: profile.id
    }
    if (jitsi_server_url !== undefined) payload.jitsi_server_url = jitsi_server_url
    if (turn_server_url !== undefined) payload.turn_server_url = turn_server_url

    if (settings) {
      const { error: updateError } = await supabase
        .from('video_provider_settings')
        .update(payload)
        .eq('id', settings.id)
      error = updateError
    } else {
      const { error: insertError } = await supabase
        .from('video_provider_settings')
        .insert({
          ...payload,
          jitsi_server_url: payload.jitsi_server_url ?? null,
          turn_server_url: payload.turn_server_url ?? null
        })
      error = insertError
    }

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ ok: true })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error interno'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
