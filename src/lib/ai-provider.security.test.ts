import { describe, it, expect, vi, beforeEach } from 'vitest'
import { streamAIProvider, supportsStreaming } from './ai-provider'

describe('AI Provider Stream Security (SEC-30)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('never leaks Gemini AIza keys to OpenAI and falls back to Gemini endpoint', async () => {
    expect(supportsStreaming('AIzaSyFakeGeminiKey', 'gemini-1.5-flash')).toBe(false)

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '{"summary":"ok"}' }] } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    )

    const deltas: string[] = []
    const result = await streamAIProvider(
      'AIzaSyFakeGeminiKey',
      'gemini-1.5-flash',
      [{ role: 'user', content: 'Generar borrador' }],
      0.2,
      500,
      (full) => deltas.push(full)
    )

    expect(fetchSpy).toHaveBeenCalledTimes(1)
    const [calledUrl] = fetchSpy.mock.calls[0]
    expect(String(calledUrl)).toContain('generativelanguage.googleapis.com')
    expect(String(calledUrl)).not.toContain('api.openai.com')
    expect(deltas).toEqual(['{"summary":"ok"}'])
    expect(result.reply).toBe('{"summary":"ok"}')
  })
})
