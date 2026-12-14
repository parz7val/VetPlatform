import { createAdminClient } from '@/lib/supabase/admin'
import { callAIProvider } from '@/lib/ai-provider'
import { recordAiUsage } from '@/services/ai/ai-usage.service'

export type RiskLevel = 'optimal' | 'monitor' | 'warning' | 'critical'

export interface PetEvaluationResult {
  petId: string
  petName: string
  weekNumber: number
  year: number
  healthScore: number
  riskLevel: RiskLevel
  summary: string
  alerts: string[]
  recommendedAction: string
}

function getWeekAndYear(d: Date = new Date()): { week: number; year: number } {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const dayNum = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1))
  const weekNo = Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7)
  return { week: weekNo, year: date.getUTCFullYear() }
}

/**
 * Evalúa clínicamente los hábitos de la última semana de una mascota.
 */
export async function evaluatePetWeeklyHealth(petId: string): Promise<PetEvaluationResult | null> {
  const admin = createAdminClient()
  const { week, year } = getWeekAndYear()

  // 1. Obtener mascota y dueño
  const { data: pet, error: petErr } = await admin
    .from('pets')
    .select('id, name, species, breed, weight, notes, owner_id')
    .eq('id', petId)
    .single()

  if (petErr || !pet) {
    console.error('[PetRadar] Pet not found:', petErr?.message)
    return null
  }

  // 2. Obtener user_id para telemetría
  const { data: owner } = await admin
    .from('profiles')
    .select('user_id')
    .eq('id', pet.owner_id)
    .maybeSingle()

  // 3. Consultar últimos 7 días de habit_logs
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
  const { data: habits } = await admin
    .from('habit_logs')
    .select('*')
    .eq('pet_id', petId)
    .gte('created_at', sevenDaysAgo)
    .order('created_at', { ascending: true })

  let score = 100
  const alerts: string[] = []

  if (!habits || habits.length === 0) {
    score = 75
    alerts.push('Sin registros de hábitos durante los últimos 7 días. Se requiere monitoreo.')
  } else {
    // Análisis de hidratación
    const waterLogs = habits.map(h => Number(h.water_intake_ml)).filter(v => !isNaN(v) && v >= 0)
    const lowWaterCount = waterLogs.filter(v => v < 150).length
    if (lowWaterCount >= 3) {
      score -= 30
      alerts.push('Alerta de Hidratación: 3 o más días con consumo de agua anormalmente bajo (<150ml).')
    }

    // Análisis de actividad física
    const activityLogs = habits.map(h => Number(h.activity_minutes)).filter(v => !isNaN(v))
    if (activityLogs.length > 0) {
      const avgActivity = activityLogs.reduce((a, b) => a + b, 0) / activityLogs.length
      if (avgActivity < 15) {
        score -= 20
        alerts.push('Letargo / Baja Actividad: Promedio inferior a 15 minutos diarios.')
      }
    }

    // Análisis de peso
    const weights = habits.map(h => Number(h.weight_kg)).filter(v => !isNaN(v) && v > 0)
    if (weights.length >= 2) {
      const delta = weights[weights.length - 1] - weights[0]
      const pct = (delta / weights[0]) * 100
      if (pct < -5) {
        score -= 25
        alerts.push(`Pérdida de peso repentina: Reducción del ${Math.abs(pct).toFixed(1)}% en 7 días.`)
      }
    }

    // Análisis de síntomas digestivos en notas
    const symptomKeywords = ['vomito', 'vómito', 'diarrea', 'decaído', 'decaida', 'fiebre', 'sangre']
    for (const h of habits) {
      const note = (h.notes || '').toLowerCase()
      for (const kw of symptomKeywords) {
        if (note.includes(kw)) {
          score -= 15
          alerts.push(`Síntoma reportado en bitácora: Posible ${kw}.`)
          break
        }
      }
    }
  }

  score = Math.max(10, Math.min(100, score))

  let riskLevel: RiskLevel = 'optimal'
  if (score < 50) riskLevel = 'critical'
  else if (score < 70) riskLevel = 'warning'
  else if (score < 85) riskLevel = 'monitor'

  // 4. Síntesis Clínica con IA
  const { data: agent } = await admin
    .from('ai_agent')
    .select('openai_api_key, model')
    .eq('id', 'default')
    .maybeSingle()

  const apiKey = agent?.openai_api_key || process.env.MINIMAX_API_KEY || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY
  const model = agent?.model || (process.env.MINIMAX_API_KEY ? 'MiniMax-M3.1-Flash' : 'gemini-2.0-flash')

  let summary = `Semana ${week}: Puntuación clínica ${score}/100 (${riskLevel.toUpperCase()}). ${alerts.join(' ')}`
  let recommendedAction = riskLevel === 'critical'
    ? 'Se recomienda agendar videoconsulta veterinaria inmediata o acudir a urgencias.'
    : riskLevel === 'warning'
    ? 'Monitorear ingesta de agua y programar revisión de control.'
    : 'Mantener la rutina actual y continuar registrando hábitos.'

  if (apiKey) {
    try {
      const prompt = `Eres un veterinario jefe revisando el informe semanal del radar clínico para esta mascota:
Mascota: ${pet.name} (${pet.species === 'cat' ? 'Gato' : 'Perro'})
Puntuación de salud calculada: ${score}/100
Nivel de riesgo: ${riskLevel}
Alertas detectadas: ${alerts.length > 0 ? alerts.join('; ') : 'Ninguna anomalía'}

Genera un resumen clínico empático para el tutor (2 oraciones) y una recomendación veterinaria accionable (1 oración).
Responde en formato JSON válido:
{
  "summary": "texto",
  "recommended_action": "texto"
}`

      const { reply } = await callAIProvider(
        apiKey,
        model,
        [
          { role: 'system', content: 'Responde exclusivamente en JSON válido.' },
          { role: 'user', content: prompt }
        ],
        0.3,
        500,
        { jsonMode: true }
      )

      let clean = reply.trim()
      if (clean.startsWith('```json')) clean = clean.replace(/^```json\s*/, '').replace(/```\s*$/, '')
      else if (clean.startsWith('```')) clean = clean.replace(/^```\s*/, '').replace(/```\s*$/, '')

      const parsed = JSON.parse(clean)
      if (parsed.summary) summary = parsed.summary
      if (parsed.recommended_action) recommendedAction = parsed.recommended_action

      if (owner?.user_id) {
        await recordAiUsage({
          userId: owner.user_id,
          feature: 'clinical_radar',
          promptTokens: 250,
          completionTokens: 300,
          model,
          metadata: { petId, score, riskLevel },
        })
      }
    } catch (err: any) {
      console.warn('[PetRadar] AI call fallback:', err.message)
    }
  }

  // 5. Guardar evaluación en BD (upsert por semana y año)
  await admin
    .from('weekly_pet_evaluations')
    .upsert({
      pet_id: petId,
      week_number: week,
      year,
      health_score: score,
      risk_level: riskLevel,
      summary,
      alerts,
      recommended_action: recommendedAction,
    }, { onConflict: 'pet_id,week_number,year' })

  // 6. Alerta proactiva al tutor si se detecta riesgo crítico o advertencia (BUG-15)
  if (pet.owner_id && (riskLevel === 'critical' || riskLevel === 'warning')) {
    try {
      const isCrit = riskLevel === 'critical'
      const { data: recentNotif } = await admin
        .from('notifications')
        .select('id')
        .eq('recipient_id', pet.owner_id)
        .eq('type', 'clinical_radar_alert')
        .eq('metadata->>pet_id', petId)
        .gt('created_at', new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString())
        .maybeSingle()

      if (!recentNotif) {
        await admin.from('notifications').insert({
          recipient_id: pet.owner_id,
          sender_id: null,
          type: 'clinical_radar_alert',
          title: isCrit ? `Alerta clínica urgente: ${pet.name}` : `Aviso de salud preventivo: ${pet.name}`,
          body: isCrit
            ? `El radar clínico detectó anomalías severas en los hábitos de ${pet.name} (Score ${score}/100). Revisa las recomendaciones inmediatas.`
            : `El análisis semanal de hábitos de ${pet.name} indica variaciones que requieren atención (Score ${score}/100).`,
          action_url: `/owner/pets/${petId}?tab=salud`,
          metadata: { pet_id: petId, health_score: score, risk_level: riskLevel, week_number: week, year },
        })
      }
    } catch (notifErr: any) {
      console.warn('[PetRadar] Error sending tutor alert notification:', notifErr?.message)
    }
  }

  return {
    petId,
    petName: pet.name,
    weekNumber: week,
    year,
    healthScore: score,
    riskLevel,
    summary,
    alerts,
    recommendedAction,
  }
}

/**
 * Barrido por lotes semanal para el Radar Clínico con concurrencia controlada
 */
export async function runWeeklyEvaluationBatch(limit = 50): Promise<{
  processed: number
  criticalCount: number
  warningCount: number
}> {
  const admin = createAdminClient()
  const { data: pets } = await admin
    .from('pets')
    .select('id')
    .eq('is_active', true)
    .limit(limit)

  if (!pets) return { processed: 0, criticalCount: 0, warningCount: 0 }

  let criticalCount = 0
  let warningCount = 0

  // Chunks de 3 concurrentes para respetar límites de timeout
  const chunkSize = 3
  for (let i = 0; i < pets.length; i += chunkSize) {
    const chunk = pets.slice(i, i + chunkSize)
    const results = await Promise.allSettled(chunk.map(p => evaluatePetWeeklyHealth(p.id)))

    for (const res of results) {
      if (res.status === 'fulfilled' && res.value) {
        if (res.value.riskLevel === 'critical') criticalCount++
        else if (res.value.riskLevel === 'warning') warningCount++
      }
    }
  }

  return {
    processed: pets.length,
    criticalCount,
    warningCount,
  }
}
