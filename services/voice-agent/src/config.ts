import { z } from 'zod';

const urlSchema = z.string().url();
const optionalString = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().min(1).optional(),
);
const optionalUrl = z.preprocess(
  (value) => (value === '' ? undefined : value),
  urlSchema.optional(),
);
const optionalWsUrl = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().regex(/^wss?:\/\//, 'debe usar ws:// o wss://').optional(),
);

export const envSchema = z.object({
  LIVEKIT_URL: z.string().regex(/^wss?:\/\//, 'LIVEKIT_URL debe usar ws:// o wss://'),
  LIVEKIT_API_KEY: z.string().min(1),
  LIVEKIT_API_SECRET: z.string().min(32),
  LIVEKIT_AGENT_NAME: z.string().min(1).default('owner-voice-agent'),
  VOICE_INTERNAL_SECRET: z.string().min(32),
  VOICE_RAG_URL: urlSchema,
  VOICE_RAG_TIMEOUT_MS: z.coerce.number().int().min(500).max(15_000).default(4_000),
  VOICE_RAG_MAX_SOURCES: z.coerce.number().int().min(1).max(8).default(5),
  VOICE_SESSION_MAX_SECONDS: z.coerce.number().int().min(300).max(1_800).default(600),
  VOICE_ASSISTANT_NAME: z.string().min(1).default('Vera'),
  VOICE_BUSINESS_NAME: z.string().min(1).default('Petfhans'),
  // `simulated` no reserva nada real: la asistente confirmaría una cita que no
  // existe. Por eso el valor por defecto es `off` y la herramienta ni siquiera
  // se registra salvo que alguien la active a mano para una demo.
  VOICE_SCHEDULING_MODE: z.enum(['off', 'simulated']).default('off'),
  VOICE_HEALTH_PORT: z.coerce.number().int().min(1).max(65_535).default(8081),
  VOICE_LOG_LEVEL: z.enum(['fatal', 'error']).default('error'),
  VOICE_STT_PROVIDER: z.enum(['deepgram']).default('deepgram'),
  VOICE_STT_MODEL: z.string().min(1).default('nova-3'),
  VOICE_STT_LANGUAGE: z.string().min(2).default('es'),
  DEEPGRAM_API_KEY: z.string().min(1),
  DEEPGRAM_BASE_URL: urlSchema.optional(),
  VOICE_LLM_PROVIDER: z.enum(['openai', 'openai-compatible']).default('openai'),
  VOICE_LLM_MODEL: z.string().min(1).default('gpt-5.4-mini'),
  VOICE_LLM_BASE_URL: urlSchema.optional(),
  OPENAI_API_KEY: z.string().min(1),
  VOICE_TTS_PROVIDER: z.enum(['cartesia', 'inworld']).default('cartesia'),
  // No `.default()` here on purpose: the Cartesia-specific model name ('sonic-3')
  // must not leak into the Inworld branch. The Cartesia default is applied later,
  // only inside the Cartesia branch of `createTts` in agent.ts, so Inworld
  // deployments fall through to the Inworld plugin's own default model instead
  // of inheriting Cartesia's.
  VOICE_TTS_MODEL: optionalString,
  VOICE_TTS_LANGUAGE: z.string().min(2).default('es'),
  VOICE_TTS_VOICE: optionalString,
  CARTESIA_API_KEY: optionalString,
  CARTESIA_BASE_URL: urlSchema.optional(),
  INWORLD_API_KEY: optionalString,
  INWORLD_BASE_URL: optionalUrl,
  INWORLD_WS_URL: optionalWsUrl,
  INWORLD_VOICE_ID: optionalString,
}).superRefine((data, ctx) => {
  if (data.VOICE_TTS_PROVIDER === 'cartesia' && !data.CARTESIA_API_KEY) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'CARTESIA_API_KEY es obligatorio cuando VOICE_TTS_PROVIDER=cartesia',
      path: ['CARTESIA_API_KEY'],
    });
  }

  if (data.VOICE_TTS_PROVIDER === 'inworld' && !data.INWORLD_API_KEY) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'INWORLD_API_KEY es obligatorio cuando VOICE_TTS_PROVIDER=inworld',
      path: ['INWORLD_API_KEY'],
    });
  }
});

export type VoiceConfig = z.infer<typeof envSchema>;

export const loadConfig = (environment: NodeJS.ProcessEnv = process.env): VoiceConfig => {
  const result = envSchema.safeParse(environment);

  if (result.success) {
    return result.data;
  }

  const invalidNames = result.error.issues
    .map((issue) => issue.path.join('.'))
    .filter(Boolean)
    .sort();

  throw new Error(`Configuración de voz inválida: ${invalidNames.join(', ')}`);
};
