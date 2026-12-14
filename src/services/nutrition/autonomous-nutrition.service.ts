import { createAdminClient } from '@/lib/supabase/admin'
import { callAIProvider } from '@/lib/ai-provider'
import { recordAiUsage } from '@/services/ai/ai-usage.service'
import { parseSafeDate } from '@/lib/utils/date'

export interface AutonomousNutritionPlan {
  id: string
  pet_id: string
  period_start: string
  period_end: string
  daily_calories_target: number
  macros: {
    protein_pct: number
    fat_pct: number
    carbs_pct: number
  }
  recipes: Array<{
    id: string
    title: string
    subtitle: string
    type: 'comida_natural' | 'snack'
    prep_time: number
    rating: number
    emoji: string
    ingredients: string[]
    preparation: string[]
    nutritional_tip: string
  }>
  ai_analysis: string
  is_active: boolean
  created_at: string
}

/**
 * Calcula Requerimiento Energético en Reposo (RER) y Mantenimiento (MER)
 * según los estándares nutricionales veterinarios de WSAVA / NRC.
 */
export function calculatePetCaloricNeeds(pet: {
  species: string
  weight: number | null
  neutered: boolean | null
  ageMonths: number
  recentActivityMinutesAvg?: number
  weightDeltaKg?: number
}): number {
  const weight = Number(pet.weight) || (pet.species === 'cat' ? 4 : 10)
  // RER = 70 * (peso ^ 0.75)
  const rer = 70 * Math.pow(weight, 0.75)

  let multiplier = 1.6 // perro adulto entero por defecto
  if (pet.species === 'cat') {
    multiplier = pet.neutered ? 1.2 : 1.4
  } else {
    // perro
    if (pet.ageMonths < 4) multiplier = 3.0
    else if (pet.ageMonths < 12) multiplier = 2.0
    else if (pet.neutered) multiplier = 1.4
    else multiplier = 1.6
  }

  // Ajuste por tracking de actividad
  if (pet.recentActivityMinutesAvg !== undefined) {
    if (pet.recentActivityMinutesAvg > 90) multiplier += 0.2
    else if (pet.recentActivityMinutesAvg < 30) multiplier -= 0.1
  }

  // Ajuste defensivo por variación de peso
  if (pet.weightDeltaKg !== undefined) {
    if (pet.weightDeltaKg > 0.5) multiplier *= 0.9 // mascota aumentando de peso -> reducir 10%
    else if (pet.weightDeltaKg < -0.5) multiplier *= 1.1 // mascota bajando de peso -> aumentar 10%
  }

  return Math.round(rer * multiplier)
}

/**
 * Genera de forma 100% autónoma un plan de nutrición para una mascota
 * sin intervención de configuración por el usuario o administrador.
 */
export async function generateAutonomousNutritionForPet(petId: string): Promise<AutonomousNutritionPlan | null> {
  const admin = createAdminClient()

  // 1. Obtener perfil de la mascota y su tutor
  const { data: pet, error: petErr } = await admin
    .from('pets')
    .select('id, name, species, breed, birth_date, weight, gender, neutered, notes, owner_id')
    .eq('id', petId)
    .single()

  if (petErr || !pet) {
    console.error('[AutonomousNutrition] Pet query error:', petErr?.message)
    return null
  }

  // 2. Obtener user_id del dueño para telemetría
  const { data: ownerProfile } = await admin
    .from('profiles')
    .select('user_id')
    .eq('id', pet.owner_id)
    .maybeSingle()

  const ownerUserId = ownerProfile?.user_id

  // 3. Obtener tracking de los últimos 7 días de habit_logs
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
  const { data: habits } = await admin
    .from('habit_logs')
    .select('*')
    .eq('pet_id', petId)
    .gte('created_at', sevenDaysAgo)
    .order('created_at', { ascending: false })

  // Calcular métricas de tracking
  let avgActivity = 45
  let weightDelta = 0
  if (habits && habits.length > 0) {
    const activitySum = habits.reduce((acc, h) => acc + (Number(h.activity_minutes) || 0), 0)
    avgActivity = Math.round(activitySum / habits.length)

    const weightLogs = habits.map(h => Number(h.weight_kg)).filter(w => !isNaN(w) && w > 0)
    if (weightLogs.length >= 2) {
      weightDelta = weightLogs[0] - weightLogs[weightLogs.length - 1]
    }
  }

  // 4. Calcular edad en meses
  let ageMonths = 24
  if (pet.birth_date) {
    const bDate = parseSafeDate(pet.birth_date)
    if (bDate) {
      ageMonths = Math.max(1, Math.floor((Date.now() - bDate.getTime()) / (1000 * 60 * 60 * 24 * 30)))
    }
  }

  const dailyCalories = calculatePetCaloricNeeds({
    species: pet.species,
    weight: pet.weight,
    neutered: pet.neutered,
    ageMonths,
    recentActivityMinutesAvg: avgActivity,
    weightDeltaKg: weightDelta,
  })

  // 5. Configuración de IA
  const { data: agent } = await admin
    .from('ai_agent')
    .select('openai_api_key, model, is_active')
    .eq('id', 'default')
    .maybeSingle()

  const apiKey = agent?.openai_api_key || process.env.MINIMAX_API_KEY || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY
  const model = agent?.model || (process.env.MINIMAX_API_KEY ? 'MiniMax-M3.1-Flash' : 'gemini-2.0-flash')

  let generatedRecipes: any[] = []
  let analysisText = `Plan nutricional adaptado a ${pet.name}. Consumo calórico calculado: ${dailyCalories} kcal/día con actividad media de ${avgActivity} min.`

  if (apiKey) {
    const prompt = `Eres un veterinario nutricionista de élite. Genera un plan de alimentación semanal y 3 recetas naturales específicas para esta mascota basándote en su perfil y su tracking reciente de actividad:
Nombre: ${pet.name}
Especie: ${pet.species === 'cat' ? 'Gato' : 'Perro'}
Raza: ${pet.breed || 'Mestizo'}
Edad: ${Math.floor(ageMonths / 12)} años y ${ageMonths % 12} meses
Peso: ${pet.weight || 'N/D'} kg
Esterilizado/a: ${pet.neutered ? 'Sí' : 'No'}
Notas clínicas / alergias: ${pet.notes || 'Ninguna reportada'}
Meta calórica diaria calculada: ${dailyCalories} kcal
Actividad diaria reciente: ${avgActivity} minutos/día
Variación de peso semanal: ${weightDelta > 0 ? `+${weightDelta.toFixed(1)} kg` : `${weightDelta.toFixed(1)} kg`}

Responde ÚNICAMENTE en JSON válido con este formato:
{
  "analysis": "Breve diagnóstico nutricional de 2 oraciones sobre sus requerimientos",
  "macros": { "protein_pct": 28, "fat_pct": 18, "carbs_pct": 54 },
  "recipes": [
    {
      "id": "nutri_1",
      "title": "Nombre de receta",
      "subtitle": "Beneficio clave",
      "type": "comida_natural",
      "prep_time": 15,
      "rating": 5,
      "emoji": "🍲",
      "ingredients": ["Ingrediente 1 con gramos", "Ingrediente 2 con gramos"],
      "preparation": ["Paso 1", "Paso 2"],
      "nutritional_tip": "Consejo veterinario específico"
    }
  ]
}`

    try {
      const { reply } = await callAIProvider(
        apiKey,
        model,
        [
          { role: 'system', content: 'Eres un nutricionista veterinario. Respondes exclusivamente en formato JSON estructurado.' },
          { role: 'user', content: prompt }
        ],
        0.4,
        1200,
        { jsonMode: true }
      )

      let clean = reply.trim()
      if (clean.startsWith('```json')) clean = clean.replace(/^```json\s*/, '').replace(/```\s*$/, '')
      else if (clean.startsWith('```')) clean = clean.replace(/^```\s*/, '').replace(/```\s*$/, '')

      const parsed = JSON.parse(clean)
      if (parsed.recipes && Array.isArray(parsed.recipes)) {
        generatedRecipes = parsed.recipes.map((r: any, idx: number) => ({
          id: r.id || `nutri_${Date.now()}_${idx}`,
          title: String(r.title || 'Receta equilibrada').slice(0, 60),
          subtitle: String(r.subtitle || 'Aporte nutricional veterinario').slice(0, 100),
          type: r.type === 'snack' ? 'snack' : 'comida_natural',
          prep_time: Math.max(5, Math.floor(Number(r.prep_time) || 15)),
          rating: 5,
          emoji: typeof r.emoji === 'string' && r.emoji ? r.emoji : '🍲',
          ingredients: Array.isArray(r.ingredients) ? r.ingredients.map(String) : ['Ingredientes seleccionados'],
          preparation: Array.isArray(r.preparation) ? r.preparation.map(String) : ['Mezclar y servir a temperatura ambiente.'],
          nutritional_tip: String(r.nutritional_tip || 'Aporte adecuado para sus requerimientos metabólicos.').slice(0, 200),
        }))
      }
      if (parsed.analysis) {
        analysisText = String(parsed.analysis).slice(0, 500)
      }

      // Registrar telemetría de IA
      if (ownerUserId) {
        await recordAiUsage({
          userId: ownerUserId,
          feature: 'nutrition',
          promptTokens: 400,
          completionTokens: 600,
          model,
          metadata: { petId, petName: pet.name },
        })
      }
    } catch (err: any) {
      console.warn('[AutonomousNutrition] AI generation failed, using fallback:', err.message)
    }
  }

  // Si no se generaron recetas por IA, usar fallback determinista
  if (generatedRecipes.length === 0) {
    generatedRecipes = [
      {
        id: `auto_${Date.now()}_1`,
        title: pet.species === 'cat' ? 'Salmón con Calabacín al Vapor' : 'Pavo Cocido con Arroz y Zanahorias',
        subtitle: 'Comida natural completa equilibrada para su metabolismo',
        type: 'comida_natural',
        prep_time: 20,
        rating: 5,
        emoji: '🍲',
        ingredients: [
          `Porción calculada para ${dailyCalories} kcal diarias`,
          'Proteína magra sin huesos ni sal',
          'Vegetales cocidos ricos en fibra soluble'
        ],
        preparation: [
          'Cocinar los ingredientes al vapor sin condimentos.',
          'Picar en trozos acordes al tamaño de su mandíbula.',
          'Servir a temperatura ambiente.'
        ],
        nutritional_tip: `Aporte óptimo para mantener su peso de ${pet.weight || 'control'} kg con ${avgActivity} min de actividad.`
      }
    ]
  }

  // 6. Fechas del período (vigencia de 7 días)
  const periodStart = new Date().toISOString().slice(0, 10)
  const periodEnd = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

  // Desactivar planes anteriores de la mascota
  await admin
    .from('pet_nutrition_plans')
    .update({ is_active: false })
    .eq('pet_id', petId)

  // 7. Insertar nuevo plan en base de datos
  const { data: newPlan, error: insertErr } = await admin
    .from('pet_nutrition_plans')
    .insert({
      pet_id: petId,
      period_start: periodStart,
      period_end: periodEnd,
      daily_calories_target: dailyCalories,
      macros: { protein_pct: 28, fat_pct: 18, carbs_pct: 54 },
      recipes: generatedRecipes,
      ai_analysis: analysisText,
      is_active: true,
    })
    .select('*')
    .single()

  if (insertErr) {
    console.error('[AutonomousNutrition] Insert error:', insertErr.message)
    return null
  }

  return newPlan as AutonomousNutritionPlan
}

/**
 * Barrido por lotes para todas las mascotas activas que no tengan
 * plan actualizado en los últimos 7 días.
 */
export async function runAutonomousNutritionBatch(limit = 25): Promise<{
  processed: number
  generated: number
  errors: number
}> {
  const admin = createAdminClient()
  const today = new Date().toISOString().slice(0, 10)

  // Buscar mascotas activas
  const { data: pets, error } = await admin
    .from('pets')
    .select('id, name')
    .eq('is_active', true)
    .limit(limit)

  if (error || !pets) {
    return { processed: 0, generated: 0, errors: 0 }
  }

  let generated = 0
  let errors = 0

  // Procesar en chunks de 3 concurrentes para evitar rebasar límites de tiempo serverless
  const chunkSize = 3
  for (let i = 0; i < pets.length; i += chunkSize) {
    const chunk = pets.slice(i, i + chunkSize)
    const results = await Promise.allSettled(
      chunk.map(async (pet) => {
        // Verificar si ya tiene plan vigente hoy (evita el desfase de 14 días)
        const { data: currentPlan } = await admin
          .from('pet_nutrition_plans')
          .select('id')
          .eq('pet_id', pet.id)
          .gte('period_end', today)
          .eq('is_active', true)
          .maybeSingle()

        if (!currentPlan) {
          return await generateAutonomousNutritionForPet(pet.id)
        }
        return null
      })
    )

    for (const res of results) {
      if (res.status === 'fulfilled') {
        if (res.value) generated++
      } else {
        errors++
        console.error('[runAutonomousNutritionBatch] Chunk execution error:', res.reason)
      }
    }
  }

  return {
    processed: pets.length,
    generated,
    errors,
  }
}
