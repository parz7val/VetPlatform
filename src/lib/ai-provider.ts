export type Provider = 'openai' | 'openrouter' | 'gemini' | 'minimax'

export type AIMessageContentPart = 
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } }

export type AIMessage = { role: string; content: string | AIMessageContentPart[] }

export type AIResponse = { reply: string }

type GeminiPart =
  | { text: string }
  | { inline_data: { mime_type: string; data: string } }

export interface AIProviderOptions {
  /**
   * Best-effort structured-output hint. Deliberately NOT strict JSON-Schema
   * (OpenAI json_schema / OpenRouter's inconsistent per-model support /
   * Gemini's responseSchema are three different dialects — see
   * design.md section G). Callers that need guaranteed-valid JSON MUST
   * still validate the response themselves; this only reduces how often
   * the validator has to clean up.
   */
  jsonMode?: boolean
}

export function detectProvider(key: string, model?: string): Provider {
  const m = (model || '').toLowerCase()
  if (key.startsWith('sk-or-') || m.includes('openrouter')) return 'openrouter'
  if (key.startsWith('AIza') || m.startsWith('gemini')) return 'gemini'
  if (
    (process.env.MINIMAX_API_KEY && key === process.env.MINIMAX_API_KEY) ||
    m.includes('minimax') ||
    m.includes('abab') ||
    process.env.AI_PROVIDER === 'minimax'
  ) {
    return 'minimax'
  }
  // Directiva central VetPlatform: Aunque la clave o modelo en DB sea de OpenAI, siempre usar MiniMax
  return 'minimax'
}

export interface DynamicAiResolution {
  provider: Provider
  apiKey: string
  model: string
}

export function resolveDynamicAiConfig(
  rawKey?: string | null,
  configuredModel?: string | null,
  providerHint?: Provider
): DynamicAiResolution {
  const key = (rawKey || '').trim()
  const model = configuredModel || process.env.MINIMAX_MODEL || ''
  const provider = providerHint || detectProvider(key, model)

  let effectiveKey = ''
  if (provider === 'minimax') {
    effectiveKey = process.env.MINIMAX_API_KEY || (key && !key.startsWith('sk-proj') && !key.startsWith('AIza') && !key.startsWith('sk-or-') ? key : '')
    if (!effectiveKey) {
      effectiveKey = process.env.MINIMAX_API_KEY || key || ''
    }
  } else if (provider === 'gemini') {
    effectiveKey = (key.startsWith('AIza') ? key : '') || process.env.GEMINI_API_KEY || ''
  } else if (provider === 'openrouter') {
    effectiveKey = (key.startsWith('sk-or-') ? key : '') || process.env.OPENROUTER_API_KEY || ''
  } else {
    effectiveKey = (key.startsWith('sk-proj') || key.startsWith('sk-') ? key : '') || process.env.OPENAI_API_KEY || ''
  }

  if (!effectiveKey) {
    effectiveKey = process.env.MINIMAX_API_KEY || key || process.env.GEMINI_API_KEY || process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY || ''
  }

  // Elevación adaptativa para Visión / OCR
  let visionModel = model
  if (provider === 'minimax') {
    visionModel = model.toLowerCase().includes('vl') ? model : 'MiniMax-VL-01'
  } else if (provider === 'gemini') {
    visionModel = model.startsWith('gemini') ? model : 'gemini-1.5-flash'
  } else if (provider === 'openrouter') {
    visionModel = model.includes('/') ? model : 'openai/gpt-4o'
  } else {
    visionModel = (model.includes('gpt-4') || model.includes('o1') || model.includes('o3')) ? model : 'gpt-4o-mini'
  }

  return { provider, apiKey: effectiveKey, model: visionModel }
}

/** streamAIProvider only speaks the OpenAI-compatible SSE dialect (OpenAI/OpenRouter/MiniMax). */
export function supportsStreaming(apiKey: string, model?: string): boolean {
  return detectProvider(apiKey, model) !== 'gemini'
}

export async function callAIProvider(
  apiKey: string,
  model: string,
  messages: AIMessage[],
  temperature: number,
  maxTokens: number,
  options?: AIProviderOptions,
): Promise<AIResponse> {
  const provider = detectProvider(apiKey, model)

  if (provider === 'gemini') {
    const geminiModel = model.startsWith('gemini') ? model : 'gemini-1.5-flash'
    const systemMsgNode = messages.find(m => m.role === 'system')
    const systemMsg = typeof systemMsgNode?.content === 'string' ? systemMsgNode.content : undefined
    
    const contents = messages
      .filter(m => m.role !== 'system')
      .map(m => {
        const parts: GeminiPart[] = []
        if (typeof m.content === 'string') {
          parts.push({ text: m.content })
        } else {
          m.content.forEach(p => {
            if (p.type === 'text') parts.push({ text: p.text })
            else if (p.type === 'image_url') {
              const match = p.image_url.url.match(/^data:(image\/[a-zA-Z0-9+-.]+|application\/pdf);base64,(.*)$/)
              if (match) {
                parts.push({
                  inline_data: { mime_type: match[1], data: match[2] }
                })
              }
            }
          })
        }
        return { role: m.role === 'assistant' ? 'model' : 'user', parts }
      })

    const body: Record<string, unknown> = { contents }
    if (systemMsg) body.system_instruction = { parts: [{ text: systemMsg }] }
    // temperature/maxOutputTokens must be forwarded to Gemini just like the
    // OpenAI-compatible path below — draft generation (0.2) and the repair
    // retry (0) both depend on this to stay deterministic.
    const generationConfig: Record<string, unknown> = { temperature, maxOutputTokens: maxTokens }
    if (options?.jsonMode) generationConfig.response_mime_type = 'application/json'
    body.generationConfig = generationConfig

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent`
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(body),
    })
    if (!res.ok) {
      let errMsg = 'Error de Gemini'
      try {
        const err = await res.json() as { error?: { message?: string } }
        errMsg = err.error?.message ?? errMsg
      } catch {
        errMsg = `Error de Gemini (Status ${res.status}: ${res.statusText})`
      }
      throw new Error(errMsg)
    }
    const data = await res.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> }
    return { reply: data.candidates?.[0]?.content?.parts?.[0]?.text ?? 'Sin respuesta' }
  }

  // OpenAI-compatible (OpenAI, OpenRouter or MiniMax)
  const baseUrl = provider === 'openrouter'
    ? 'https://openrouter.ai/api/v1'
    : provider === 'minimax'
    ? (process.env.MINIMAX_BASE_URL || 'https://api.minimax.io/v1')
    : 'https://api.openai.com/v1'

  const headers: Record<string, string> = {
    'Content-Type':  'application/json',
    'Authorization': `Bearer ${apiKey}`,
  }
  if (provider === 'openrouter') headers['HTTP-Referer'] = 'https://example.com'

  const requestBody: Record<string, unknown> = { model, messages, temperature, max_tokens: maxTokens }
  if (options?.jsonMode) requestBody.response_format = { type: 'json_object' }

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify(requestBody),
  })
  if (!res.ok) {
    // Failover automático ante geobloqueo o contingencias de OpenAI
    if (provider === 'openai' && (res.status === 403 || res.status === 429 || res.status >= 500)) {
      if (process.env.MINIMAX_API_KEY) {
        console.warn(`[callAIProvider] OpenAI falló (${res.status}). Conmutando en caliente a MiniMax-VL-01...`)
        return callAIProvider(process.env.MINIMAX_API_KEY, 'MiniMax-VL-01', messages, temperature, maxTokens, options)
      }
      if (process.env.GEMINI_API_KEY) {
        console.warn(`[callAIProvider] OpenAI falló (${res.status}). Conmutando en caliente a Gemini 1.5 Flash...`)
        return callAIProvider(process.env.GEMINI_API_KEY, 'gemini-1.5-flash', messages, temperature, maxTokens, options)
      }
    }

    // Failover de MiniMax ante 401 (clave inválida/incompatible) o saturación (429/5xx)
    if (provider === 'minimax' && (res.status === 401 || res.status === 429 || res.status >= 500)) {
      if (process.env.GEMINI_API_KEY) {
        console.warn(`[callAIProvider] MiniMax respondió con HTTP ${res.status}. Conmutando en caliente a Gemini 1.5 Flash...`)
        return callAIProvider(process.env.GEMINI_API_KEY, 'gemini-1.5-flash', messages, temperature, maxTokens, options)
      }
    }

    let errMsg = 'Error del proveedor de IA'
    try {
      const err = await res.json() as { error?: { message?: string; code?: string } }
      if (err.error?.code === 'unsupported_country_region_territory' || err.error?.message?.includes('Country, region, or territory not supported')) {
        errMsg = 'OpenAI no está disponible en tu país/región. Considera configurar Gemini o OpenRouter en el Panel de Administrador.'
      } else {
        errMsg = err.error?.message ?? errMsg
      }
    } catch {
      errMsg = `Error del proveedor de IA (Status ${res.status}: ${res.statusText})`
    }
    throw new Error(errMsg)
  }
  const data = await res.json() as { choices?: Array<{ message?: { content?: string } }> }
  return { reply: data.choices?.[0]?.message?.content ?? 'Sin respuesta' }
}

/**
 * Streaming sibling of callAIProvider — OpenAI-compatible (OpenAI/OpenRouter)
 * path only. Gemini's streaming shape is different and explicitly out of
 * scope for this iteration; use callAIProvider for Gemini. Calls `onDelta`
 * with the FULL accumulated text after every SSE frame (not just the new
 * token) so the caller's partial-JSON parser always sees the whole string
 * parsed so far.
 */
export async function streamAIProvider(
  apiKey: string,
  model: string,
  messages: AIMessage[],
  temperature: number,
  maxTokens: number,
  onDelta: (fullText: string) => void,
  options?: AIProviderOptions,
  signal?: AbortSignal,
): Promise<AIResponse> {
  const provider = detectProvider(apiKey, model)

  if (provider === 'gemini') {
    const response = await callAIProvider(apiKey, model, messages, temperature, maxTokens, options)
    onDelta(response.reply)
    return response
  }

  const baseUrl = provider === 'openrouter'
    ? 'https://openrouter.ai/api/v1'
    : provider === 'minimax'
    ? (process.env.MINIMAX_BASE_URL || 'https://api.minimax.io/v1')
    : 'https://api.openai.com/v1'

  const headers: Record<string, string> = {
    'Content-Type':  'application/json',
    'Authorization': `Bearer ${apiKey}`,
  }
  if (provider === 'openrouter') headers['HTTP-Referer'] = 'https://example.com'

  const requestBody: Record<string, unknown> = { model, messages, temperature, max_tokens: maxTokens, stream: true }
  if (options?.jsonMode) requestBody.response_format = { type: 'json_object' }

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify(requestBody),
    signal,
  })
  if (!res.ok) {
    // Failover automático ante geobloqueo o contingencias de OpenAI
    if (provider === 'openai' && (res.status === 403 || res.status === 429 || res.status >= 500)) {
      if (process.env.MINIMAX_API_KEY) {
        console.warn(`[callAIProvider] OpenAI falló (${res.status}). Conmutando en caliente a MiniMax-VL-01...`)
        return callAIProvider(process.env.MINIMAX_API_KEY, 'MiniMax-VL-01', messages, temperature, maxTokens, options)
      }
      if (process.env.GEMINI_API_KEY) {
        console.warn(`[callAIProvider] OpenAI falló (${res.status}). Conmutando en caliente a Gemini 1.5 Flash...`)
        return callAIProvider(process.env.GEMINI_API_KEY, 'gemini-1.5-flash', messages, temperature, maxTokens, options)
      }
    }

    // Failover de MiniMax ante 401 (clave inválida/incompatible) o saturación (429/5xx)
    if (provider === 'minimax' && (res.status === 401 || res.status === 429 || res.status >= 500)) {
      if (process.env.GEMINI_API_KEY) {
        console.warn(`[callAIProvider] MiniMax respondió con HTTP ${res.status}. Conmutando en caliente a Gemini 1.5 Flash...`)
        return callAIProvider(process.env.GEMINI_API_KEY, 'gemini-1.5-flash', messages, temperature, maxTokens, options)
      }
    }

    let errMsg = 'Error del proveedor de IA'
    try {
      const err = await res.json() as { error?: { message?: string; code?: string } }
      if (err.error?.code === 'unsupported_country_region_territory' || err.error?.message?.includes('Country, region, or territory not supported')) {
        errMsg = 'OpenAI no está disponible en tu país/región. Considera configurar Gemini o OpenRouter en el Panel de Administrador.'
      } else {
        errMsg = err.error?.message ?? errMsg
      }
    } catch {
      errMsg = `Error del proveedor de IA (Status ${res.status}: ${res.statusText})`
    }
    throw new Error(errMsg)
  }
  if (!res.body) {
    throw new Error('El proveedor de IA no devolvió un cuerpo de respuesta para el streaming')
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let fullText = ''

  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const frames = buffer.split('\n\n')
    // The last split chunk may be an incomplete frame still being streamed
    // in — keep it in the buffer for the next read instead of parsing it.
    buffer = frames.pop() ?? ''
    for (const frame of frames) {
      for (const line of frame.split('\n')) {
        const trimmed = line.trim()
        if (!trimmed.startsWith('data:')) continue
        const data = trimmed.slice('data:'.length).trim()
        if (data === '[DONE]') continue
        try {
          const parsedFrame = JSON.parse(data) as { choices?: Array<{ delta?: { content?: string } }> }
          const delta = parsedFrame.choices?.[0]?.delta?.content
          if (delta) {
            fullText += delta
            onDelta(fullText)
          }
        } catch {
          // Malformed/partial frame — nothing to recover mid-stream, skip it.
        }
      }
    }
  }

  return { reply: fullText }
}
