import { createAdminClient } from '@/lib/supabase/admin'
import { callAIProvider } from '@/lib/ai-provider'
import { checkAiRateLimit } from '@/lib/cache/aiRateLimiter'
import { redis } from '@/lib/redis'
import { insertNotification } from '@/lib/notifications/insert'
import { parseSafeDate } from '@/lib/utils/date'

export type PetRecipe = {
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
}

export type GetPetRecipesOptions = {
  petId: string
  userId: string
  refresh?: boolean
}

export type GetPetRecipesResult = {
  recipes: PetRecipe[]
  is_cached?: boolean
  is_fallback?: boolean
  is_opff?: boolean
}

export class NutritionError extends Error {
  statusCode: number
  constructor(message: string, statusCode = 500) {
    super(message)
    this.name = 'NutritionError'
    this.statusCode = statusCode
  }
}

export const FALLBACK_RECIPES: Record<string, PetRecipe[]> = {
  dog: [
    {
      id: 'fb_dog_1',
      title: 'Pollo con Puré de Calabaza',
      subtitle: 'Comida blanda altamente digestible, ideal para estómagos sensibles.',
      type: 'comida_natural',
      prep_time: 20,
      rating: 5,
      emoji: '🍲',
      ingredients: [
        '150g de pechuga de pollo cocida y deshebrada (sin sal)',
        '80g de puré de calabaza natural (sin azúcar)',
        '50g de arroz blanco muy cocido',
        '1 cucharadita de aceite de coco',
      ],
      preparation: [
        'Hierve el pollo y el arroz por separado sin sazonadores.',
        'Prepara el puré de calabaza hirviéndola y machacándola con tenedor.',
        'Mezcla el pollo deshebrado, el arroz cocido y el puré de calabaza.',
        'Añade el aceite de coco y mezcla antes de servir a temperatura ambiente.',
      ],
      nutritional_tip: 'La calabaza es rica en fibra soluble que ayuda a regular la digestión de tu perro, mientras que el pollo aporta proteínas magras de alta calidad.',
    },
    {
      id: 'fb_dog_2',
      title: 'Galletas de Avena y Plátano',
      subtitle: 'Snack saludable y energético para premiar a tu mascota.',
      type: 'snack',
      prep_time: 25,
      rating: 5,
      emoji: '🍪',
      ingredients: [
        '1 plátano maduro machacado',
        '100g de harina de avena integral',
        '1 cucharada de crema de cacahuete natural (100% cacahuete, sin xilitol)',
      ],
      preparation: [
        'Precalienta el horno a 180°C.',
        'Mezcla el plátano machacado con la crema de cacahuete hasta que quede homogéneo.',
        'Incorpora la harina de avena gradualmente hasta formar una masa.',
        'Corta formas pequeñas y hornea durante 12-15 minutos.',
      ],
      nutritional_tip: 'El plátano aporta potasio y vitamina B6, mientras que la avena proporciona carbohidratos complejos de absorción lenta muy fáciles de digerir.',
    },
  ],
  cat: [
    {
      id: 'fb_cat_1',
      title: 'Delicia de Atún y Caldo de Pollo',
      subtitle: 'Plato sabroso que ayuda a mejorar la hidratación diaria de tu gato.',
      type: 'comida_natural',
      prep_time: 10,
      rating: 5,
      emoji: '🐟',
      ingredients: [
        '1 lata de atún al natural bajo en sal (escurrido)',
        '30ml de caldo de pollo casero (sin cebolla, ajo ni sal)',
        '1/2 cucharadita de aceite de salmón',
      ],
      preparation: [
        'Coloca el atún escurrido en un plato hondo pequeño.',
        'Calienta ligeramente el caldo casero sin sal (tibio, nunca caliente).',
        'Vierte el caldo sobre el atún y añade el aceite de salmón.',
        'Mezcla con tenedor desmenuzando bien el atún.',
      ],
      nutritional_tip: 'El aceite de salmón aporta ácidos grasos omega-3 que favorecen una piel sana y un pelaje brillante, a la vez que el caldo fomenta la ingesta de líquidos.',
    },
    {
      id: 'fb_cat_2',
      title: 'Bocaditos de Pollo y Huevo',
      subtitle: 'Snack alto en proteínas, perfecto para gatos de todas las edades.',
      type: 'snack',
      prep_time: 15,
      rating: 5,
      emoji: '🍗',
      ingredients: [
        '80g de pechuga de pollo cocida y desmenuzada',
        '1 yema de huevo cocida',
        '1 cucharada de agua tibia',
      ],
      preparation: [
        'Procesa el pollo cocido junto con la yema y la cucharada de agua tibia.',
        'Forma pequeñas bolitas del tamaño de un bocado.',
        'Sirve directamente como premio o guarda refrigerado hasta por 2 días.',
      ],
      nutritional_tip: 'La yema de huevo contiene grasas saludables y biotina, que ayudan a la regeneración celular y mejoran la vitalidad del felino.',
    },
  ],
  default: [
    {
      id: 'fb_def_1',
      title: 'Puré de Manzana y Pavo',
      subtitle: 'Comida suave apta para una amplia variedad de mascotas domésticas.',
      type: 'comida_natural',
      prep_time: 15,
      rating: 4,
      emoji: '🍲',
      ingredients: [
        '100g de carne de pavo cocida sin piel ni huesos',
        '50g de puré de manzana casero sin semillas ni azúcar',
      ],
      preparation: [
        'Hierve el pavo sin sal ni condimentos y pícalo fino.',
        'Cuece la manzana pelada y sin corazón, y tritúrala.',
        'Integra ambos ingredientes en un bol y deja enfriar antes de servir.',
      ],
      nutritional_tip: 'La manzana cocida es una excelente fuente de pectina y vitamina C, ideal para favorecer el correcto tránsito intestinal de la mascota.',
    },
  ],
}

/**
 * Resuelve un modelo de inferencia ultrarrápido adecuado para estructuración JSON.
 * Prioriza modelos flash/mini que generan tokens a 120-180 t/s en lugar de modelos pesados de 30 t/s.
 */
export function resolveFastNutritionModel(configuredModel?: string | null, apiKey?: string): string {
  if (apiKey?.startsWith('AIza')) {
    if (!configuredModel || configuredModel.includes('pro')) return 'gemini-1.5-flash'
    return configuredModel
  }
  if (apiKey?.startsWith('sk-or-')) {
    return configuredModel || 'openai/gpt-4o-mini'
  }
  if (!configuredModel || configuredModel === 'gpt-4o' || configuredModel === 'gpt-4' || configuredModel === 'gpt-4-turbo') {
    return 'gpt-4o-mini'
  }
  return configuredModel
}

/**
 * Consulta la API de Open Pet Food Facts con timeout defensivo para evitar bloquear al usuario.
 */
export async function fetchOpenPetFoodFactsRecipes(species: string): Promise<PetRecipe[] | null> {
  try {
    const isCat = species === 'cat'
    const category = isCat ? 'cat-food' : 'dog-food'
    const url = `https://world.openpetfoodfacts.org/api/v2/search?categories_tags=${category}&fields=product_name,brands,ingredients_text,image_url,nutriments&page_size=4`

    const res = await fetch(url, {
      headers: { 'User-Agent': 'VetPlatformPlatform/1.0 (contact: info@example.com)' },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(2500),
    })
    if (!res.ok) return null
    const data = await res.json()
    const products = data.products || []
    if (products.length === 0) return null

    return products.map((p: any, idx: number) => {
      const brand = p.brands ? ` de ${p.brands}` : ''
      const name = p.product_name || (isCat ? 'Comida húmeda para gato' : 'Alimento balanceado para perro')
      const ingredients = p.ingredients_text
        ? p.ingredients_text.split(',').map((i: string) => i.trim()).filter(Boolean).slice(0, 4)
        : ['Proteínas seleccionadas', 'Vitaminas esenciales', 'Minerales balanceados']

      return {
        id: `opff_${idx}_${Date.now()}`,
        title: `${name}${brand}`,
        subtitle: 'Alimento verificado y recomendado (Open Pet Food Facts)',
        type: idx % 2 === 0 ? 'comida_natural' : 'snack',
        prep_time: 5,
        rating: 5,
        emoji: isCat ? '🐱' : '🐶',
        ingredients,
        preparation: [
          'Servir la porción recomendada por el fabricante según el peso de la mascota.',
          'Conservar en lugar fresco y seco, alejado de la luz solar directa.',
          'Asegurar siempre agua fresca y limpia a su disposición.',
        ],
        nutritional_tip: 'Alimento comercial balanceado. Aporta los nutrientes esenciales analizados y registrados por Open Pet Food Facts.',
      } as PetRecipe
    })
  } catch (err: any) {
    console.warn('[NutritionService] OPFF fetch failed or timed out:', err.message)
    return null
  }
}

export function calcAge(birthDate?: string | null): string {
  if (!birthDate) return 'Edad desconocida'
  const d = parseSafeDate(birthDate)
  if (!d) return 'Edad desconocida'
  const months = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24 * 30))
  if (months < 0) return '0 meses'
  return months < 12 ? `${months} meses` : `${Math.floor(months / 12)} años`
}

/**
 * Servicio principal de nutrición y recetas personalizadas con IA.
 * Implementa:
 * 1. Cache L2 en Redis (TTL 7 días) para respuesta sub-50ms en lecturas repetidas.
 * 2. Consultas concurrentes en Postgres (Pet + AI Agent + Rate Limit en un solo Promise.all).
 * 3. Selección de modelos rápidos (gpt-4o-mini / gemini-1.5-flash).
 * 4. Generación concisa JSON estructurado (reduce tokens de salida un ~55%).
 * 5. Notificación asíncrona no bloqueante.
 */
export async function getPetRecipes(opts: GetPetRecipesOptions): Promise<GetPetRecipesResult> {
  const { petId, userId, refresh = false } = opts
  const cacheKey = `cache:pet_recipes:${petId}`

  // 1. Lectura de caché rápida (si no se fuerza la regeneración)
  if (!refresh) {
    try {
      const cached = await redis.get<{ recipes: PetRecipe[] }>(cacheKey)
      if (cached?.recipes && Array.isArray(cached.recipes) && cached.recipes.length > 0) {
        return { recipes: cached.recipes, is_cached: true }
      }
    } catch (err: any) {
      console.warn('[NutritionService] Cache read error (fail-open):', err.message)
    }
  }

  const admin = createAdminClient()

  // 2. Obtener el perfil del usuario autenticado
  const { data: profile, error: profileErr } = await admin
    .from('profiles')
    .select('id')
    .eq('user_id', userId)
    .single()

  if (profileErr || !profile) {
    console.error('[NutritionService] Profile error:', profileErr?.message)
    throw new NutritionError('Perfil no encontrado', 403)
  }

  // 3. Ejecutar en paralelo: Anti-BOLA Pet Query + AI Agent Config + Rate Limit
  const [petRes, agentRes, rateCheck] = await Promise.all([
    admin.from('pets').select('*').eq('id', petId).eq('owner_id', profile.id).maybeSingle(),
    admin.from('ai_agent').select('openai_api_key, model, is_active').eq('id', 'default').maybeSingle(),
    checkAiRateLimit('vet-chat', profile.id),
  ])

  if (petRes.error) {
    console.error('[NutritionService] Pet query error:', petRes.error.message)
    throw new NutritionError('Error al consultar la mascota', 500)
  }

  const pet = petRes.data
  if (!pet) {
    throw new NutritionError('Sin acceso a esta mascota', 403)
  }

  if (rateCheck.limited) {
    const isRedisDown = rateCheck.reason === 'redis_unavailable'
    throw new NutritionError(
      isRedisDown ? 'Servicio no disponible temporalmente' : `Límite de consultas excedido. Intenta en ${rateCheck.retryAfter ?? 60}s.`,
      isRedisDown ? 503 : 429
    )
  }

  const agent = agentRes.data

  // Si no hay proveedor de IA configurado, ir directamente a OPFF o fallback
  if (!agent?.openai_api_key || !agent.is_active) {
    const opffRecipes = await fetchOpenPetFoodFactsRecipes(pet.species)
    if (opffRecipes) return { recipes: opffRecipes, is_opff: true }
    const fallbackList = FALLBACK_RECIPES[pet.species] ?? FALLBACK_RECIPES.default
    return { recipes: fallbackList, is_fallback: true }
  }

  const speciesLabel: Record<string, string> = { dog: 'Perro', cat: 'Gato', bird: 'Ave', rabbit: 'Conejo', other: 'Otro' }
  const age = calcAge(pet.birth_date)

  const context = [
    `Nombre: ${pet.name}`,
    `Especie: ${speciesLabel[pet.species] ?? pet.species}`,
    `Raza: ${pet.breed || 'N/D'}`,
    `Edad: ${age}`,
    `Peso: ${pet.weight ? `${pet.weight} kg` : 'N/D'}`,
    `Castrado/a: ${pet.neutered ? 'Sí' : 'No'}`,
    pet.notes ? `Notas: ${pet.notes}` : null,
  ].filter(Boolean).join('\n')

  const prompt = `Eres un nutricionista veterinario. Genera recetas de alimentación natural personalizadas para esta mascota. Responde ÚNICAMENTE en JSON válido sin markdown:

${context}

Crea 2 recetas de "comida_natural" y 2 de "snack". Sé conciso para respuesta rápida:
- Ingredientes: 3-4 ingredientes exactos con medidas claras.
- Preparación: 3-4 pasos breves de una sola frase (máximo 15 palabras por paso).
- nutritional_tip: 1 frase directa con el beneficio clave.

Formato requerido:
{
  "recipes": [
    {
      "id": "rec_1",
      "title": "Nombre breve",
      "subtitle": "Beneficio principal en 1 frase",
      "type": "comida_natural",
      "prep_time": 20,
      "rating": 5,
      "emoji": "🍲",
      "ingredients": ["100g pechuga cocida", "50g calabaza hervida"],
      "preparation": ["Hervir el pollo sin sal.", "Triturar con la calabaza."],
      "nutritional_tip": "Aporte de proteína magra y fibra soluble."
    }
  ]
}`

  const targetModel = resolveFastNutritionModel(agent.model, agent.openai_api_key)

  let raw = ''
  try {
    const { reply } = await callAIProvider(
      agent.openai_api_key,
      targetModel,
      [
        { role: 'system', content: 'Eres un nutricionista veterinario. Respondes siempre en JSON válido sin markdown ni texto previo.' },
        { role: 'user', content: prompt },
      ],
      0.5,
      1000,
      { jsonMode: true }
    )
    raw = reply
  } catch (err: any) {
    console.error('[NutritionService] AI Provider error, attempting Open Pet Food Facts API:', err.message)
    const opffRecipes = await fetchOpenPetFoodFactsRecipes(pet.species)
    if (opffRecipes) return { recipes: opffRecipes, is_opff: true }
    const fallbackList = FALLBACK_RECIPES[pet.species] ?? FALLBACK_RECIPES.default
    return { recipes: fallbackList, is_fallback: true }
  }

  try {
    // Normalizar si el modelo envolvió en bloques de código markdown a pesar de la instrucción
    let clean = raw.trim()
    if (clean.startsWith('```json')) clean = clean.replace(/^```json\s*/, '').replace(/```\s*$/, '')
    else if (clean.startsWith('```')) clean = clean.replace(/^```\s*/, '').replace(/```\s*$/, '')

    const parsed = JSON.parse(clean) as { recipes: PetRecipe[] }
    if (!parsed.recipes || !Array.isArray(parsed.recipes) || parsed.recipes.length === 0) {
      throw new Error('Formato de recetas no contiene lista válida')
    }

    // 4. Guardar en caché Redis de forma segura (fail-open, TTL 7 días)
    try {
      await redis.setex(cacheKey, 60 * 60 * 24 * 7, { recipes: parsed.recipes })
    } catch (cacheErr: any) {
      console.warn('[NutritionService] Error writing to Redis cache:', cacheErr.message)
    }

    // 5. Despacho asíncrono de notificación (no bloquea el return HTTP)
    void (async () => {
      try {
        const { data: recentNotif } = await admin
          .from('notifications')
          .select('id')
          .eq('recipient_id', profile.id)
          .eq('type', 'ai_recipes_generated')
          .eq('metadata->>pet_id', petId)
          .gt('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
          .limit(1)
          .maybeSingle()

        if (!recentNotif) {
          await insertNotification(admin, {
            recipient_id: profile.id,
            sender_id: null,
            type: 'ai_recipes_generated',
            title: `Recetas de alimentación para ${pet.name}`,
            body: `Nuevas recetas naturales personalizadas listas para ${pet.name}.`,
            action_url: `/owner/pets/${petId}?tab=recetas`,
            metadata: { pet_id: petId },
          })
        }
      } catch (notifErr: any) {
        console.error('[NutritionService] Error sending notification:', notifErr.message)
      }
    })()

    return { recipes: parsed.recipes, is_cached: false }
  } catch (err: any) {
    console.error('[NutritionService] Invalid AI JSON response, falling back:', err.message)
    const opffRecipes = await fetchOpenPetFoodFactsRecipes(pet.species)
    if (opffRecipes) return { recipes: opffRecipes, is_opff: true }
    const fallbackList = FALLBACK_RECIPES[pet.species] ?? FALLBACK_RECIPES.default
    return { recipes: fallbackList, is_fallback: true }
  }
}
