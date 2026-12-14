import { createAdminClient } from '@/lib/supabase/admin'

export type AIFeature = 'nutrition' | 'ocr_kibble' | 'health_tips' | 'clinical_radar' | 'chat'

export interface RecordAiUsageParams {
  userId: string
  feature: AIFeature
  promptTokens: number
  completionTokens: number
  model: string
  metadata?: Record<string, any>
}

export interface UserAiQuotaSummary {
  userId: string
  isUnlimited: boolean
  tokenQuota: number
  tokensUsedThisMonth: number
  tokensRemaining: number
  ocrQuota: number
  ocrScansThisMonth: number
  ocrRemaining: number
  totalCostUsd: number
  canUseAi: boolean
}

// Cost calculation per million tokens (approximate standard pricing)
const MODEL_PRICING_PER_MILLION: Record<string, { prompt: number; completion: number }> = {
  'minimax-m3.1-flash': { prompt: 0.10, completion: 0.20 },
  'minimax-text-01': { prompt: 0.20, completion: 1.10 },
  'abab6.5s-chat': { prompt: 0.15, completion: 0.30 },
  'gemini-2.0-flash': { prompt: 0.10, completion: 0.40 },
  'gemini-1.5-flash': { prompt: 0.075, completion: 0.30 },
  'gemini-1.5-pro': { prompt: 1.25, completion: 5.00 },
  'gpt-4o': { prompt: 2.50, completion: 10.00 },
  'gpt-4o-mini': { prompt: 0.15, completion: 0.60 },
  'claude-sonnet-4-5': { prompt: 3.00, completion: 15.00 },
  'default': { prompt: 0.20, completion: 0.80 },
}

export function normalizeModelName(rawModel: string): string {
  let m = (rawModel || '').trim().toLowerCase()
  if (m.startsWith('models/')) m = m.replace('models/', '')
  if (m.startsWith('openai/')) m = m.replace('openai/', '')
  if (m.startsWith('google/')) m = m.replace('google/', '')
  if (m.startsWith('anthropic/')) m = m.replace('anthropic/', '')
  return m
}

export function calculateAiCost(model: string, promptTokens: number, completionTokens: number): number {
  const norm = normalizeModelName(model)
  const pricing = MODEL_PRICING_PER_MILLION[norm] || MODEL_PRICING_PER_MILLION.default
  const cleanPrompt = Math.max(0, Math.floor(Number(promptTokens) || 0))
  const cleanCompletion = Math.max(0, Math.floor(Number(completionTokens) || 0))
  const promptCost = (cleanPrompt / 1_000_000) * pricing.prompt
  const completionCost = (cleanCompletion / 1_000_000) * pricing.completion
  return Number((promptCost + completionCost).toFixed(6))
}

/**
 * Registra el consumo exacto de tokens y costo en base de datos.
 */
export async function recordAiUsage(params: RecordAiUsageParams): Promise<{ id: string; costUsd: number } | null> {
  const admin = createAdminClient()
  const cleanPrompt = Math.max(0, Math.floor(Number(params.promptTokens) || 0))
  const cleanCompletion = Math.max(0, Math.floor(Number(params.completionTokens) || 0))
  const costUsd = calculateAiCost(params.model, cleanPrompt, cleanCompletion)

  try {
    const { data, error } = await admin
      .from('user_ai_usage')
      .insert({
        user_id: params.userId,
        feature: params.feature,
        tokens_prompt: cleanPrompt,
        tokens_completion: cleanCompletion,
        model: params.model,
        cost_usd: costUsd,
        metadata: params.metadata || {},
      })
      .select('id')
      .single()

    if (error) {
      console.error('[AiUsageService] Error recording usage:', error.message)
      return null
    }

    return { id: data.id, costUsd }
  } catch (err: any) {
    console.error('[AiUsageService] Unexpected error recording usage:', err?.message || err)
    return null
  }
}

/**
 * Consulta la cuota y consumo del mes actual para un usuario determinado.
 */
export async function getUserAiQuotaAndUsage(userId: string): Promise<UserAiQuotaSummary> {
  const admin = createAdminClient()
  const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()

  // 1. Obtener overrides si existen
  const { data: override } = await admin
    .from('user_plan_overrides')
    .select('monthly_token_quota, monthly_ocr_quota, is_unlimited_ai, trial_ends_at')
    .eq('user_id', userId)
    .maybeSingle()

  const isTrialValid = override?.trial_ends_at ? new Date(override.trial_ends_at) > new Date() : false
  const isUnlimited = Boolean(override?.is_unlimited_ai || isTrialValid)
  const tokenQuota = override?.monthly_token_quota ?? 100000
  const ocrQuota = override?.monthly_ocr_quota ?? 15

  // 2. Sumar consumo del mes actual
  const { data: logs, error } = await admin
    .from('user_ai_usage')
    .select('tokens_total, feature, cost_usd')
    .eq('user_id', userId)
    .gte('created_at', startOfMonth)

  if (error || !logs) {
    return {
      userId,
      isUnlimited,
      tokenQuota,
      tokensUsedThisMonth: 0,
      tokensRemaining: tokenQuota,
      ocrQuota,
      ocrScansThisMonth: 0,
      ocrRemaining: ocrQuota,
      totalCostUsd: 0,
      canUseAi: true,
    }
  }

  const tokensUsedThisMonth = logs.reduce((acc, row) => acc + (Number(row.tokens_total) || 0), 0)
  const ocrScansThisMonth = logs.filter(row => row.feature === 'ocr_kibble').length
  const totalCostUsd = logs.reduce((acc, row) => acc + (Number(row.cost_usd) || 0), 0)

  const tokensRemaining = Math.max(0, tokenQuota - tokensUsedThisMonth)
  const ocrRemaining = Math.max(0, ocrQuota - ocrScansThisMonth)
  const canUseAi = isUnlimited || tokensRemaining > 0

  return {
    userId,
    isUnlimited,
    tokenQuota,
    tokensUsedThisMonth,
    tokensRemaining,
    ocrQuota,
    ocrScansThisMonth,
    ocrRemaining,
    totalCostUsd: Number(totalCostUsd.toFixed(4)),
    canUseAi,
  }
}

/**
 * Agregación analítica global de consumo de IA para el Panel de Superadmin.
 */
export async function getGlobalAiAnalytics(periodDays = 30): Promise<{
  totalCostUsd: number
  totalTokens: number
  totalRequests: number
  byFeature: Record<string, { requests: number; tokens: number; cost: number }>
  byModel: Record<string, { requests: number; tokens: number; cost: number }>
  topUsers: Array<{ userId: string; tokens: number; cost: number; requests: number }>
}> {
  const admin = createAdminClient()
  const cutoff = new Date(Date.now() - periodDays * 24 * 60 * 60 * 1000).toISOString()

  const { data: logs, error } = await admin
    .from('user_ai_usage')
    .select('user_id, feature, tokens_total, model, cost_usd')
    .gte('created_at', cutoff)
    .limit(10000)

  if (error || !logs) {
    return {
      totalCostUsd: 0,
      totalTokens: 0,
      totalRequests: 0,
      byFeature: {},
      byModel: {},
      topUsers: [],
    }
  }

  let totalCostUsd = 0
  let totalTokens = 0
  const byFeature: Record<string, { requests: number; tokens: number; cost: number }> = {}
  const byModel: Record<string, { requests: number; tokens: number; cost: number }> = {}
  const userMap: Record<string, { userId: string; tokens: number; cost: number; requests: number }> = {}

  for (const row of logs) {
    const tokens = Number(row.tokens_total) || 0
    const cost = Number(row.cost_usd) || 0
    totalTokens += tokens
    totalCostUsd += cost

    // By feature
    if (!byFeature[row.feature]) byFeature[row.feature] = { requests: 0, tokens: 0, cost: 0 }
    byFeature[row.feature].requests += 1
    byFeature[row.feature].tokens += tokens
    byFeature[row.feature].cost += cost

    // By model
    const m = row.model || 'desconocido'
    if (!byModel[m]) byModel[m] = { requests: 0, tokens: 0, cost: 0 }
    byModel[m].requests += 1
    byModel[m].tokens += tokens
    byModel[m].cost += cost

    // By user
    if (!userMap[row.user_id]) userMap[row.user_id] = { userId: row.user_id, tokens: 0, cost: 0, requests: 0 }
    userMap[row.user_id].tokens += tokens
    userMap[row.user_id].cost += cost
    userMap[row.user_id].requests += 1
  }

  const topUsers = Object.values(userMap)
    .sort((a, b) => b.tokens - a.tokens)
    .slice(0, 10)

  // Enriquecer con nombres y correos de profiles
  if (topUsers.length > 0) {
    const userIds = topUsers.map(u => u.userId)
    const { data: profs } = await admin
      .from('profiles')
      .select('user_id, full_name, email')
      .in('user_id', userIds)

    const profMap = new Map((profs || []).map(p => [p.user_id, p]))
    for (const u of topUsers) {
      const p = profMap.get(u.userId)
      ;(u as any).fullName = p?.full_name || 'Usuario'
      ;(u as any).email = p?.email || ''
    }
  }

  return {
    totalCostUsd: Number(totalCostUsd.toFixed(4)),
    totalTokens,
    totalRequests: logs.length,
    byFeature,
    byModel,
    topUsers,
  }
}
