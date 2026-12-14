/**
 * Generación de embeddings para el RAG del asistente de voz.
 *
 * Vive en el backend de Next.js. El worker del agente NO genera embeddings ni
 * habla con Supabase: delega en el endpoint interno, que usa este helper.
 */

import { VOICE_EMBEDDING_MODEL, getEmbeddingApiKey } from './config'

export interface EmbeddingResult {
  embedding: number[]
  model: string
}

/**
 * Genera el vector de embedding para una consulta de texto usando la API de
 * OpenAI. Lanza si falta la clave o si la API responde con error.
 */
export const generateQueryEmbedding = async (
  input: string,
  apiKey: string = getEmbeddingApiKey(),
): Promise<EmbeddingResult> => {
  const trimmed = input.trim()
  if (!trimmed) throw new Error('[voice/embeddings] input vacío')
  if (!apiKey) throw new Error('[voice/embeddings] falta la clave de embeddings')

  const res = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: VOICE_EMBEDDING_MODEL,
      input: trimmed,
    }),
  })

  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`
    try {
      const err = (await res.json()) as { error?: { message?: string } }
      if (err.error?.message) detail = err.error.message
    } catch {
      // Ignorado: nos quedamos con el status.
    }
    throw new Error(`[voice/embeddings] error de la API: ${detail}`)
  }

  const data = (await res.json()) as {
    data?: Array<{ embedding?: number[] }>
    model?: string
  }
  const embedding = data.data?.[0]?.embedding

  if (!Array.isArray(embedding) || embedding.length === 0) {
    throw new Error('[voice/embeddings] respuesta sin embedding')
  }

  return { embedding, model: data.model ?? VOICE_EMBEDDING_MODEL }
}
