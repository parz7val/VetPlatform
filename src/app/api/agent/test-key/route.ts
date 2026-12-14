import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

const Schema = z.object({
  api_key: z.string().min(1),
  model:   z.string().default('gpt-4o-mini'),
})

type Provider = 'openai' | 'openrouter' | 'gemini' | 'minimax'

function detectProvider(key: string, model?: string): Provider {
  if (key.startsWith('sk-or-')) return 'openrouter'
  if (key.startsWith('AIza')) return 'gemini'
  if (
    key === process.env.MINIMAX_API_KEY ||
    model?.toLowerCase().includes('minimax') ||
    model?.toLowerCase().includes('abab') ||
    process.env.AI_PROVIDER === 'minimax'
  ) {
    return 'minimax'
  }
  return 'openai'
}

async function testMiniMax(apiKey: string, model: string): Promise<string> {
  const mmModel = model || 'MiniMax-M3.1-Flash'
  const response = await fetch('https://api.minimax.io/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: mmModel,
      messages: [{ role: 'user', content: '¿Estás operativo? Responde brevemente en una sola frase.' }],
      max_tokens: 50,
    }),
  })
  if (!response.ok) {
    const err = await response.json().catch(() => null) as { error?: { message?: string } } | null
    throw new Error(err?.error?.message ?? `MiniMax error (Status ${response.status})`)
  }
  const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> }
  return data.choices?.[0]?.message?.content ?? 'OK'
}

async function testOpenAI(apiKey: string, model: string): Promise<string> {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: '¿Estás operativo? Responde brevemente.' }],
      max_tokens: 50,
    }),
  })
  if (!response.ok) {
    const err = await response.json() as { error?: { message?: string } }
    throw new Error(err.error?.message ?? 'API key inválida')
  }
  const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> }
  return data.choices?.[0]?.message?.content ?? 'OK'
}

async function testOpenRouter(apiKey: string, model: string): Promise<string> {
  const orModel = model.includes('/') ? model : 'openai/gpt-4o-mini'
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
      'HTTP-Referer': 'https://example.com',
    },
    body: JSON.stringify({
      model: orModel,
      messages: [{ role: 'user', content: '¿Estás operativo? Responde brevemente.' }],
      max_tokens: 50,
    }),
  })
  if (!response.ok) {
    const err = await response.json() as { error?: { message?: string } }
    throw new Error(err.error?.message ?? 'API key inválida')
  }
  const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> }
  return data.choices?.[0]?.message?.content ?? 'OK'
}

async function testGemini(apiKey: string, model: string): Promise<string> {
  const geminiModel = model.startsWith('gemini') ? model : 'gemini-1.5-flash'
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent`
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: '¿Estás operativo? Responde brevemente.' }] }],
    }),
  })
  if (!response.ok) {
    const err = await response.json() as { error?: { message?: string } }
    throw new Error(err.error?.message ?? 'API key inválida')
  }
  const data = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> }
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? 'OK'
}

export async function POST(req: NextRequest) {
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
    return NextResponse.json({ error: 'api_key requerida' }, { status: 400 })
  }

  let api_key = parsed.data.api_key
  const model = parsed.data.model

  // Si la clave recibida es una máscara o está vacía, leer clave guardada en DB o en variables de entorno del servidor
  if (api_key.includes('••••') || api_key === 'use_env' || !api_key.trim()) {
    const { data: agent } = await admin.from('ai_agent').select('openai_api_key').eq('id', 'default').maybeSingle()
    api_key = agent?.openai_api_key || process.env.MINIMAX_API_KEY || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || ''
    if (!api_key) {
      return NextResponse.json({ error: 'No hay clave configurada en base de datos ni en variables de entorno (GitHub Secrets)' }, { status: 400 })
    }
  }

  const provider = detectProvider(api_key, model)

  try {
    let reply: string
    if (provider === 'openrouter') {
      reply = await testOpenRouter(api_key, model)
    } else if (provider === 'gemini') {
      reply = await testGemini(api_key, model)
    } else if (provider === 'minimax') {
      reply = await testMiniMax(api_key, model)
    } else {
      reply = await testOpenAI(api_key, model)
    }
    return NextResponse.json({ reply })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'API key inválida' }, { status: 400 })
  }
}
