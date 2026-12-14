import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

const Schema = z.object({
  name:           z.string().min(1),
  openai_api_key: z.string().nullable(),
  model:          z.string().min(1),
  system_prompt:  z.string().nullable(),
  skills:         z.array(z.string()),
  is_active:      z.boolean(),
  temperature:    z.number().min(0).max(1),
  db_permissions: z.record(z.string(), z.boolean()).optional(),
})

export async function PUT(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles')
    .select('role').eq('user_id', user.id).single()
  if (profile?.role !== 'superadmin') {
    return NextResponse.json({ error: 'Acceso restringido a superadmin' }, { status: 403 })
  }

  const body = await req.json().catch(() => null)
  const parsed = Schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Configuración inválida' }, { status: 400 })
  }

  const { data: existing } = await admin.from('ai_agent').select('openai_api_key').eq('id', 'default').maybeSingle()

  let finalApiKey = parsed.data.openai_api_key

  // Si la clave recibida es una máscara '••••', preservar la clave real previa de la base de datos
  if (finalApiKey && finalApiKey.includes('••••')) {
    finalApiKey = existing?.openai_api_key ?? null
  }

  const { error } = await admin.from('ai_agent').upsert({
    id: 'default',
    ...parsed.data,
    openai_api_key: finalApiKey,
    updated_at: new Date().toISOString(),
  })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
