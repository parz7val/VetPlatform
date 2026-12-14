/**
 * Configuración central del asistente de voz (LiveKit) para pet_owner.
 *
 * Todos los secretos viven en el backend de Next.js. El worker del agente
 * (owner-voice-agent) NUNCA recibe la service key de Supabase: se comunica con
 * el endpoint interno usando VOICE_INTERNAL_SECRET.
 */

/** Nombre del agente que se despacha explícitamente en la sala. */
export const VOICE_AGENT_NAME = process.env.VOICE_AGENT_NAME ?? 'owner-voice-agent'

/** TTL del JWT de LiveKit: entre 2 y 5 minutos (en segundos). */
export const VOICE_TOKEN_TTL_MIN_SECONDS = 120
export const VOICE_TOKEN_TTL_MAX_SECONDS = 300
export const VOICE_TOKEN_TTL_DEFAULT_SECONDS = 300
export const VOICE_SESSION_MAX_DEFAULT_SECONDS = 600

/** La sala de voz es 1:1 (owner + agente) → máximo 2 participantes. */
export const VOICE_MAX_PARTICIPANTS = 2

/**
 * Timeouts de sala (segundos). La sala se cierra sola si queda vacía o si el
 * owner se marcha, evitando salas huérfanas y consumo indebido.
 */
export const VOICE_ROOM_EMPTY_TIMEOUT_SECONDS = 60
export const VOICE_ROOM_DEPARTURE_TIMEOUT_SECONDS = 20

/** Límite de peticiones de token por owner en la ventana deslizante. */
export const VOICE_RATE_LIMIT_MAX_REQUESTS = 5
export const VOICE_RATE_LIMIT_WINDOW_SECONDS = 60

/** Sesiones de voz concurrentes permitidas por owner y a nivel global. */
export const VOICE_MAX_CONCURRENT_PER_OWNER = 1
export const VOICE_MAX_CONCURRENT_GLOBAL = 50

/** Modelo de embeddings para el RAG (1536 dimensiones). */
export const VOICE_EMBEDDING_MODEL = 'text-embedding-3-small'

/** Parámetros por defecto de la búsqueda semántica en la base de conocimiento. */
export const VOICE_RAG_MATCH_COUNT = 5
export const VOICE_RAG_MATCH_THRESHOLD = 0.5

interface VoiceServerEnv {
  livekitUrl: string
  livekitApiKey: string
  livekitApiSecret: string
  internalSecret: string
}

/**
 * Lee y valida las variables de entorno necesarias en el servidor para emitir
 * tokens de LiveKit. Lanza si falta alguna (fail-closed a nivel de arranque de
 * la ruta, nunca emite un token inválido).
 */
export const getVoiceServerEnv = (): VoiceServerEnv => {
  const livekitUrl =
    process.env.LIVEKIT_URL ?? process.env.NEXT_PUBLIC_LIVEKIT_URL ?? ''
  const livekitApiKey = process.env.LIVEKIT_API_KEY ?? ''
  const livekitApiSecret = process.env.LIVEKIT_API_SECRET ?? ''
  const internalSecret = process.env.VOICE_INTERNAL_SECRET ?? ''

  const missing: string[] = []
  if (!livekitUrl) missing.push('LIVEKIT_URL')
  if (!livekitApiKey) missing.push('LIVEKIT_API_KEY')
  if (!livekitApiSecret) missing.push('LIVEKIT_API_SECRET')
  if (!internalSecret) missing.push('VOICE_INTERNAL_SECRET')

  if (missing.length > 0) {
    throw new Error(
      `[voice] Faltan variables de entorno requeridas: ${missing.join(', ')}`,
    )
  }

  return { livekitUrl, livekitApiKey, livekitApiSecret, internalSecret }
}

/** URL pública del servidor LiveKit para el cliente (websocket). */
export const getPublicLivekitUrl = (): string =>
  process.env.NEXT_PUBLIC_LIVEKIT_URL ?? process.env.LIVEKIT_URL ?? ''

/** Clave para generar embeddings (comparte la del proveedor OpenAI). */
export const getEmbeddingApiKey = (): string =>
  process.env.VOICE_EMBEDDING_API_KEY ?? process.env.API_KEY_OPENAI ?? ''

/** Secreto compartido con el worker para el endpoint interno de RAG. */
export const getVoiceInternalSecret = (): string =>
  process.env.VOICE_INTERNAL_SECRET ?? ''

/** Duración máxima de una sesión activa, independiente del TTL de unión. */
export const getVoiceSessionMaxSeconds = (): number => {
  const configured = Number(process.env.VOICE_SESSION_MAX_SECONDS)
  if (!Number.isFinite(configured)) return VOICE_SESSION_MAX_DEFAULT_SECONDS
  return Math.min(Math.max(Math.floor(configured), 300), 1_800)
}
