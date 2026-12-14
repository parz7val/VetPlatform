import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  calculateAiCost,
  normalizeModelName,
  recordAiUsage,
} from '../ai-usage.service'

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(),
}))

import { createAdminClient } from '@/lib/supabase/admin'

describe('AI Usage Service & Cost Telemetry', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should normalize model names removing vendor prefixes', () => {
    expect(normalizeModelName('models/gemini-2.0-flash')).toBe('gemini-2.0-flash')
    expect(normalizeModelName('openai/gpt-4o-mini')).toBe('gpt-4o-mini')
    expect(normalizeModelName('google/gemini-1.5-flash')).toBe('gemini-1.5-flash')
    expect(normalizeModelName('anthropic/claude-sonnet-4-5')).toBe('claude-sonnet-4-5')
    expect(normalizeModelName('GPT-4o')).toBe('gpt-4o')
  })

  it('should accurately calculate token cost per million tokens', () => {
    // 100k prompt and 50k completion on gpt-4o-mini
    // prompt: 0.1M * $0.15 = $0.015
    // completion: 0.05M * $0.60 = $0.030
    // total: $0.045
    const cost = calculateAiCost('openai/gpt-4o-mini', 100000, 50000)
    expect(cost).toBe(0.045)
  })

  it('should sanitize negative or NaN token inputs', () => {
    const cost = calculateAiCost('gemini-2.0-flash', -500, NaN as any)
    expect(cost).toBe(0)
  })

  it('should insert sanitized usage record into user_ai_usage', async () => {
    const mockAdmin = {
      from: vi.fn().mockReturnValue({
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: { id: 'usage-rec-1' },
              error: null,
            }),
          }),
        }),
      }),
    }
    vi.mocked(createAdminClient).mockReturnValue(mockAdmin as any)

    const res = await recordAiUsage({
      userId: 'user-xyz',
      feature: 'nutrition',
      promptTokens: 1000,
      completionTokens: 2000,
      model: 'models/gemini-2.0-flash',
    })

    expect(res).not.toBeNull()
    expect(res?.id).toBe('usage-rec-1')
    expect(res?.costUsd).toBeGreaterThan(0)
  })
})
