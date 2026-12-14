import { createAdminClient } from '@/lib/supabase/admin'
import { callAIProvider } from '@/lib/ai-provider'
import { recordAiUsage } from '@/services/ai/ai-usage.service'

export interface HealthTipItem {
  id: string
  title: string
  content: string
  category: 'higiene' | 'nutricion' | 'salud' | 'prevencion' | 'alergias' | 'bienestar'
  target_species: 'all' | 'dog' | 'cat' | 'bird' | 'rabbit' | 'other'
  status: 'draft' | 'published' | 'archived'
  tags: string[]
  is_ai_generated: boolean
  created_at: string
  published_at: string | null
}

const VALID_CATEGORIES = new Set(['higiene', 'nutricion', 'salud', 'prevencion', 'alergias', 'bienestar'])
const VALID_SPECIES = new Set(['all', 'dog', 'cat', 'bird', 'rabbit', 'other'])

export function sanitizeHtml(str: string): string {
  return (str || '').replace(/<[^>]*>?/gm, '').trim()
}

/**
 * Genera un lote de tips de salud con IA veterinaria según especie y categoría.
 */
export async function generateHealthTipsWithAI(options: {
  category: string
  targetSpecies: string
  count?: number
  adminUserId?: string
}): Promise<Partial<HealthTipItem>[]> {
  const admin = createAdminClient()
  const count = options.count ?? 3

  const { data: agent } = await admin
    .from('ai_agent')
    .select('openai_api_key, model')
    .eq('id', 'default')
    .maybeSingle()

  const apiKey = agent?.openai_api_key || process.env.MINIMAX_API_KEY || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY
  const model = agent?.model || (process.env.MINIMAX_API_KEY ? 'MiniMax-M3.1-Flash' : 'gemini-2.0-flash')

  if (!apiKey) {
    throw new Error('Proveedor de IA no configurado')
  }

  const prompt = `Eres un veterinario especialista en educación y bienestar para tutores de mascotas.
Genera exactamente ${count} consejos de salud prácticos, rigurosos y atractivos para el público.
Categoría objetivo: ${options.category}
Especie destinataria: ${options.targetSpecies === 'all' ? 'Todas (Perros y Gatos)' : options.targetSpecies}

Requisitos:
- Título conciso (máximo 4 palabras, sin emojis).
- Contenido claro, directo y con base clínica en 2 o 3 oraciones útiles.
- 2 a 3 tags temáticos.

Responde ÚNICAMENTE en JSON válido con el siguiente esquema:
{
  "tips": [
    {
      "title": "Higiene dental avanzada",
      "content": "El cepillado regular previene la formación de placa y bacterias orales. Complementa la rutina con snacks dentales enzimáticos.",
      "category": "${options.category}",
      "target_species": "${options.targetSpecies}",
      "tags": ["dental", "prevencion", "bacterias"]
    }
  ]
}`

  const { reply } = await callAIProvider(
    apiKey,
    model,
    [
      { role: 'system', content: 'Eres un veterinario experto. Respondes exclusivamente en JSON válido.' },
      { role: 'user', content: prompt }
    ],
    0.6,
    1000,
    { jsonMode: true }
  )

  let clean = reply.trim()
  if (clean.startsWith('```json')) clean = clean.replace(/^```json\s*/, '').replace(/```\s*$/, '')
  else if (clean.startsWith('```')) clean = clean.replace(/^```\s*/, '').replace(/```\s*$/, '')

  const parsed = JSON.parse(clean)
  const tips = parsed.tips || []

  // Guardar como borradores en BD
  const inserted: Partial<HealthTipItem>[] = []
  const normCategory = VALID_CATEGORIES.has(options.category) ? options.category : 'prevencion'
  const normSpecies = VALID_SPECIES.has(options.targetSpecies) ? options.targetSpecies : 'all'

  for (const t of tips) {
    const cleanTitle = sanitizeHtml(t.title || 'Consejo veterinario').slice(0, 100)
    const cleanContent = sanitizeHtml(t.content || '').slice(0, 500)
    if (!cleanContent) continue

    const { data, error } = await admin
      .from('health_tips_cms')
      .insert({
        title: cleanTitle,
        content: cleanContent,
        category: normCategory,
        target_species: normSpecies,
        status: 'draft',
        tags: Array.isArray(t.tags) ? t.tags.map((x: any) => sanitizeHtml(String(x)).slice(0, 30)) : [],
        is_ai_generated: true,
      })
      .select('*')
      .single()

    if (!error && data) {
      inserted.push(data)
    }
  }

  if (options.adminUserId) {
    await recordAiUsage({
      userId: options.adminUserId,
      feature: 'health_tips',
      promptTokens: 350,
      completionTokens: 450,
      model,
      metadata: { count, category: options.category },
    })
  }

  return inserted
}

/**
 * Publicar un tip aprobado.
 */
export async function publishHealthTip(tipId: string): Promise<boolean> {
  const admin = createAdminClient()
  const { error } = await admin
    .from('health_tips_cms')
    .update({
      status: 'published',
      published_at: new Date().toISOString(),
    })
    .eq('id', tipId)

  return !error
}

/**
 * Archivar o eliminar un tip.
 */
export async function archiveHealthTip(tipId: string): Promise<boolean> {
  const admin = createAdminClient()
  const { error } = await admin
    .from('health_tips_cms')
    .update({ status: 'archived' })
    .eq('id', tipId)

  return !error
}

/**
 * Barrido semanal autónomo de Tips de Salud veterinarios.
 * Genera y publica nuevos consejos educativos para la semana.
 */
export async function runWeeklyHealthTipsBatch(): Promise<{
  generated: number
  published: number
}> {
  const topics: Array<{ category: 'nutricion' | 'prevencion' | 'bienestar' | 'salud'; species: 'dog' | 'cat' | 'all' }> = [
    { category: 'nutricion', species: 'all' },
    { category: 'prevencion', species: 'dog' },
    { category: 'bienestar', species: 'cat' },
    { category: 'salud', species: 'all' },
  ]

  let totalGenerated = 0
  let totalPublished = 0

  for (const item of topics) {
    try {
      const createdTips = await generateHealthTipsWithAI({
        category: item.category,
        targetSpecies: item.species,
        count: 2,
      })
      totalGenerated += createdTips.length

      for (const tip of createdTips) {
        if (tip.id) {
          const ok = await publishHealthTip(tip.id)
          if (ok) totalPublished++
        }
      }
    } catch (err: any) {
      console.warn(`[runWeeklyHealthTipsBatch] Error generando tips para ${item.category}/${item.species}:`, err?.message)
    }
  }

  return { generated: totalGenerated, published: totalPublished }
}
