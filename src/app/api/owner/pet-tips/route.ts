import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { callAIProvider } from '@/lib/ai-provider'
import { checkAiRateLimit } from '@/lib/cache/aiRateLimiter'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const petId = searchParams.get('pet_id')
  if (!petId) return NextResponse.json({ error: 'pet_id requerido' }, { status: 400 })

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const admin = createAdminClient()

  const { data: profile } = await admin.from('profiles')
    .select('id').eq('user_id', user.id).single()
  if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

  // Verify access: direct ownership (Anti-BOLA)
  const { data: owned } = await admin.from('pets')
    .select('id').eq('id', petId).eq('owner_id', profile.id).maybeSingle()
  if (!owned) return NextResponse.json({ error: 'Sin acceso a esta mascota' }, { status: 403 })

  const rateCheck = await checkAiRateLimit('vet-chat', profile.id)
  if (rateCheck.limited) {
    if (rateCheck.reason === 'redis_unavailable') {
      return NextResponse.json({ error: 'Servicio no disponible temporalmente' }, { status: 503 })
    }
    return NextResponse.json(
      { error: `Límite de consultas excedido. Intenta en ${rateCheck.retryAfter ?? 60}s.` },
      { status: 429 }
    )
  }

  const { data: pet } = await admin.from('pets').select('*').eq('id', petId).single()
  if (!pet) return NextResponse.json({ error: 'Mascota no encontrada' }, { status: 404 })

  const { data: records } = await admin.from('medical_records')
    .select('visit_date, reason, diagnosis, treatment')
    .eq('pet_id', petId)
    .order('visit_date', { ascending: false })
    .limit(5)

  const { data: agent } = await admin.from('ai_agent')
    .select('openai_api_key, model, is_active').eq('id', 'default').maybeSingle()
  
  const effectiveApiKey = agent?.openai_api_key || process.env.MINIMAX_API_KEY || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY
  if (!effectiveApiKey) {
    return NextResponse.json({ error: 'Agente IA no configurado' }, { status: 503 })
  }

  const speciesLabel: Record<string, string> = { dog: 'Perro', cat: 'Gato', bird: 'Ave', rabbit: 'Conejo', other: 'Otro' }
  const age = pet.birth_date ? calcAge(pet.birth_date) : 'desconocida'

  const context = [
    `Nombre: ${pet.name}`,
    `Especie: ${speciesLabel[pet.species] ?? pet.species}`,
    `Raza: ${pet.breed || 'N/D'}`,
    `Edad: ${age}`,
    `Peso: ${pet.weight ? `${pet.weight} kg` : 'N/D'}`,
    `Sexo: ${pet.gender === 'male' ? 'Macho' : 'Hembra'}`,
    `Castrado/a: ${pet.neutered ? 'Sí' : 'No'}`,
    pet.notes ? `Notas clínicas: ${pet.notes}` : null,
    records && records.length > 0
      ? `\nHistorial reciente:\n${records.map(r =>
          `- ${r.visit_date}: ${r.reason}${r.diagnosis ? ` (Dx: ${r.diagnosis})` : ''}${r.treatment ? ` / Tto: ${r.treatment}` : ''}`
        ).join('\n')}`
      : null,
  ].filter(Boolean).join('\n')

  const userPrompt = `Eres un veterinario experto y empático. Basándote en el perfil de esta mascota, genera 4 recomendaciones personalizadas y prácticas en español. Responde ÚNICAMENTE con JSON válido (sin markdown, sin texto extra):

${context}

Responde exactamente con este formato:
{
  "tips": [
    {
      "id": "higiene",
      "title": "Cuidado del pelaje rizado",
      "content": "Recomendación específica, creativa y práctica sobre higiene o aseo (2-3 oraciones directas y útiles)"
    },
    {
      "id": "salud",
      "title": "Higiene dental avanzada",
      "content": "Recomendación específica sobre salud general, estimulación o higiene de dientes/encías (2-3 oraciones)"
    },
    {
      "id": "nutricion",
      "title": "Control de peso estricto",
      "content": "Recomendación sobre alimentación, porciones o control de peso (2-3 oraciones)"
    },
    {
      "id": "prevencion",
      "title": "Protección ocular diaria",
      "content": "Recomendación sobre prevención médica, vacunas, oídos/ojos o controles médicos (2-3 oraciones)"
    }
  ]
}

NOTA: Los títulos deben ser altamente personalizados y creativos (máximo 3 o 4 palabras). Por ejemplo, si es un perro Poodle con ojos delicados, usa títulos específicos como "Protección ocular diaria" o "Cuidado del pelaje rizado" en lugar de palabras genéricas como "Ejercicio" o "Higiene".`


  let parsed: { tips: Array<{ id: string; title: string; content: string }> }

  try {
    const { reply } = await callAIProvider(
      effectiveApiKey,
      agent?.model ?? (effectiveApiKey.startsWith('AIza') ? 'gemini-2.0-flash' : 'gpt-4o'),
      [
        { role: 'system', content: 'Eres un veterinario experto. Respondes siempre en JSON válido sin texto adicional.' },
        { role: 'user', content: userPrompt },
      ],
      0.7,
      900,
    )
    parsed = JSON.parse(reply) as { tips: Array<{ id: string; title: string; content: string }> }
  } catch (e) {
    console.error('[pet-tips] AI Provider error, using fallback static tips:', e)
    parsed = { tips: getFallbackTips(pet.species, pet.name) }
  }

  // SPAM PREVENTION: Solo insertar si no existe notificación en las últimas 24 horas para esta mascota
  const { data: recentNotif } = await admin
    .from('notifications')
    .select('id')
    .eq('recipient_id', profile.id)
    .eq('type', 'ai_tips_generated')
    .eq('metadata->>pet_id', petId)
    .gt('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
    .limit(1)
    .maybeSingle()

  if (!recentNotif) {
    await admin.from('notifications').insert({
      recipient_id: profile.id,
      sender_id: null, // IA / Sistema
      type: 'ai_tips_generated',
      title: `✨ Consejo personalizado para ${pet.name}`,
      body: `Hemos generado recomendaciones personalizadas basadas en el historial clínico de ${pet.name}.`,
      action_url: `/owner/pets/${petId}?tab=info`,
      metadata: { pet_id: petId }
    })
  }

  return NextResponse.json(parsed)
}

function calcAge(birthDate: string): string {
  const months = Math.floor((Date.now() - new Date(birthDate).getTime()) / (1000 * 60 * 60 * 24 * 30))
  return months < 12 ? `${months} meses` : `${Math.floor(months / 12)} años`
}

function getFallbackTips(species: string, petName: string): Array<{ id: string; title: string; content: string }> {
  const dogTips = [
    {
      id: "higiene",
      title: "Cuidado del pelaje",
      content: `Asegura cepillar el pelaje de ${petName} de forma regular para evitar nudos, retirar suciedad y mantener su piel sana.`
    },
    {
      id: "salud",
      title: "Higiene dental avanzada",
      content: `Cepilla los dientes de ${petName} periódicamente con crema dental para mascotas para evitar la acumulación de sarro y problemas de encías.`
    },
    {
      id: "nutricion",
      title: "Control de peso y raciones",
      content: `Mide las porciones de comida diaria de ${petName} para prevenir el sobrepeso y evitar sobrecargar sus articulaciones.`
    },
    {
      id: "prevencion",
      title: "Protección y chequeos",
      content: `Revisa sus oídos y ojos con frecuencia en busca de enrojecimiento o suciedad, y mantén sus vacunas al día.`
    }
  ]

  const catTips = [
    {
      id: "higiene",
      title: "Prevención de bolas de pelo",
      content: `Cepilla a ${petName} frecuentemente, en especial durante temporadas de muda, para reducir la ingesta de pelo muerto.`
    },
    {
      id: "salud",
      title: "Estimulación y juego activo",
      content: `Dedica tiempo diario a jugar con ${petName} usando cañas de pescar o punteros para estimular sus reflejos y mantenerlo activo.`
    },
    {
      id: "nutricion",
      title: "Nutrición e hidratación",
      content: `Fomenta el consumo de agua limpia y combina alimento seco con húmedo para proteger el sistema urinario de ${petName}.`
    },
    {
      id: "prevencion",
      title: "Higiene del arenero",
      content: `Limpia la arena de ${petName} diariamente para evitar el estrés y prevenir infecciones o rechazo del arenero.`
    }
  ]

  const defaultTips = [
    {
      id: "higiene",
      title: "Higiene de su entorno",
      content: `Limpia y desinfecta el hábitat o zona de descanso de ${petName} con regularidad para evitar infecciones y alergias.`
    },
    {
      id: "salud",
      title: "Monitoreo de comportamiento",
      content: `Observa diariamente a ${petName} en busca de cambios en su apetito, niveles de energía o estado de ánimo.`
    },
    {
      id: "nutricion",
      title: "Nutrición equilibrada",
      content: `Proporciona a ${petName} alimento de alta calidad diseñado específicamente para su especie y edad.`
    },
    {
      id: "prevencion",
      title: "Visitas preventivas",
      content: `Agenda visitas preventivas regulares al veterinario para chequeos de rutina y desparasitaciones.`
    }
  ]

  if (species === 'dog') return dogTips
  if (species === 'cat') return catTips
  return defaultTips
}
