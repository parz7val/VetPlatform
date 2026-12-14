/**
 * embeddings — cliente server-side para generar embeddings.
 *
 * La clave se lee EXCLUSIVAMENTE de `process.env.EMBEDDING_API_KEY` y el modelo
 * de `process.env.EMBEDDING_MODEL`. Este módulo solo debe importarse desde
 * código de servidor (Route Handlers / Server Actions). La clave nunca se
 * devuelve, ni se registra, ni se envía al cliente.
 *
 * Usa el formato de la API de embeddings compatible con OpenAI
 * (`POST {baseUrl}/embeddings`), que es el estándar de facto (OpenAI, Azure,
 * OpenRouter, y la mayoría de gateways).
 */

export interface EmbeddingConfig {
  apiKey: string
  model: string
  baseUrl: string
  dimensions: number
}

const DEFAULT_BASE_URL = 'https://api.openai.com/v1'
const DEFAULT_DIMENSIONS = 1536

/**
 * Lee y valida la configuración de embeddings del entorno.
 * @throws Error con mensaje claro (sin filtrar valores) si falta algo.
 */
export const getEmbeddingConfig = (): EmbeddingConfig => {
  const apiKey = process.env.EMBEDDING_API_KEY?.trim()
  const model = process.env.EMBEDDING_MODEL?.trim()

  if (!apiKey) {
    throw new Error('EMBEDDING_API_KEY no está configurada en el servidor')
  }
  if (!model) {
    throw new Error('EMBEDDING_MODEL no está configurado en el servidor')
  }

  const baseUrl = (process.env.EMBEDDING_API_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, '')
  const dimensions = Number(process.env.EMBEDDING_DIMENSIONS ?? DEFAULT_DIMENSIONS)
  if (!Number.isInteger(dimensions) || dimensions !== DEFAULT_DIMENSIONS) {
    throw new Error(`EMBEDDING_DIMENSIONS debe ser ${DEFAULT_DIMENSIONS} para coincidir con pgvector`)
  }

  return { apiKey, model, baseUrl, dimensions }
}

interface EmbeddingApiResponse {
  data?: Array<{ embedding?: number[]; index?: number }>
  error?: { message?: string }
}

/** Tamaño de lote por petición para no exceder límites del proveedor. */
const BATCH_SIZE = 64

const embedBatch = async (inputs: string[], config: EmbeddingConfig): Promise<number[][]> => {
  const response = await fetch(`${config.baseUrl}/embeddings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      input: inputs,
      dimensions: config.dimensions,
    }),
  })

  if (!response.ok) {
    let message = `Error del proveedor de embeddings (HTTP ${response.status})`
    try {
      const body = (await response.json()) as EmbeddingApiResponse
      if (body.error?.message) message = body.error.message
    } catch {
      // Cuerpo no-JSON: se conserva el mensaje genérico con el status.
    }
    throw new Error(message)
  }

  const body = (await response.json()) as EmbeddingApiResponse
  const rows = body.data ?? []
  if (rows.length !== inputs.length) {
    throw new Error('El proveedor de embeddings devolvió un número inesperado de vectores')
  }

  // Ordena por `index` cuando el proveedor lo incluye, para preservar el orden.
  return [...rows]
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((row) => {
      if (!Array.isArray(row.embedding) || row.embedding.length !== config.dimensions) {
        throw new Error(`El proveedor debe devolver vectores de ${config.dimensions} dimensiones`)
      }
      return row.embedding
    })
}

/**
 * Genera embeddings para una lista de textos, respetando el orden de entrada.
 * Procesa en lotes de `BATCH_SIZE`.
 */
export const embedTexts = async (
  texts: string[],
  config: EmbeddingConfig = getEmbeddingConfig(),
): Promise<number[][]> => {
  if (texts.length === 0) return []

  const vectors: number[][] = []
  for (let start = 0; start < texts.length; start += BATCH_SIZE) {
    const batch = texts.slice(start, start + BATCH_SIZE)
    vectors.push(...(await embedBatch(batch, config)))
  }
  return vectors
}
