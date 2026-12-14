import { describe, it, expect, vi } from 'vitest'
import { sanitizeHtml, runWeeklyHealthTipsBatch } from '../health-tips.service'

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn().mockReturnValue({
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({
            data: { openai_api_key: 'AIzaSyMockKey', model: 'gemini-2.0-flash' },
            error: null,
          }),
        }),
      }),
      insert: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: { id: 'tip-1', title: 'Consejo' },
            error: null,
          }),
        }),
      }),
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ data: null, error: null }),
      }),
    }),
  }),
}))

vi.mock('@/lib/ai-provider', () => ({
  callAIProvider: vi.fn().mockResolvedValue({
    reply: JSON.stringify({
      tips: [
        {
          title: 'Hidratacion optima',
          content: 'El agua fresca y limpia estimula la funcion renal adecuada en caninos y felinos.',
          category: 'nutricion',
          target_species: 'all',
          tags: ['agua', 'rinon'],
        },
      ],
    }),
  }),
}))

vi.mock('@/services/ai/ai-usage.service', () => ({
  recordAiUsage: vi.fn().mockResolvedValue({ id: 'rec-1', costUsd: 0.001 }),
}))

describe('Health Tips Service - Input Hardening & Sanitization', () => {
  it('should strip malicious script tags and HTML injection from tips', () => {
    const malicious = '<script>alert("pwned")</script><b>Consejo seguro</b>'
    const clean = sanitizeHtml(malicious)
    expect(clean).toBe('alert("pwned")Consejo seguro')
    expect(clean).not.toContain('<script>')
    expect(clean).not.toContain('<b>')
  })

  it('should handle empty or null values gracefully', () => {
    expect(sanitizeHtml('')).toBe('')
    expect(sanitizeHtml(null as any)).toBe('')
    expect(sanitizeHtml(undefined as any)).toBe('')
  })

  it('should run weekly health tips batch and publish tips', async () => {
    const res = await runWeeklyHealthTipsBatch()
    expect(res.generated).toBeGreaterThan(0)
    expect(res.published).toBeGreaterThan(0)
  })
})
