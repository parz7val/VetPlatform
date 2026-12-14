import { describe, expect, it } from 'vitest';
import { envSchema } from './config.js';

const baseEnv = {
  LIVEKIT_URL: 'wss://livekit.example.com',
  LIVEKIT_API_KEY: 'livekit-api-key',
  LIVEKIT_API_SECRET: 'a'.repeat(32),
  VOICE_INTERNAL_SECRET: 'b'.repeat(32),
  VOICE_RAG_URL: 'https://rag.example.com',
  DEEPGRAM_API_KEY: 'deepgram-api-key',
  OPENAI_API_KEY: 'openai-api-key',
  CARTESIA_API_KEY: 'cartesia-api-key',
};

describe('envSchema VOICE_TTS_PROVIDER', () => {
  it('defaults to cartesia when VOICE_TTS_PROVIDER is unset', () => {
    const result = envSchema.safeParse(baseEnv);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.VOICE_TTS_PROVIDER).toBe('cartesia');
    }
  });

  it('parses successfully for inworld with INWORLD_API_KEY set and no CARTESIA_API_KEY', () => {
    const envWithoutCartesiaKey = { ...baseEnv };
    delete (envWithoutCartesiaKey as Record<string, unknown>).CARTESIA_API_KEY;
    const env = {
      ...envWithoutCartesiaKey,
      VOICE_TTS_PROVIDER: 'inworld',
      INWORLD_API_KEY: 'inworld-api-key',
    };

    const result = envSchema.safeParse(env);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.VOICE_TTS_PROVIDER).toBe('inworld');
      expect(result.data.INWORLD_API_KEY).toBe('inworld-api-key');
    }
  });

  it('fails when VOICE_TTS_PROVIDER is inworld without INWORLD_API_KEY', () => {
    const envWithoutCartesiaKey = { ...baseEnv };
    delete (envWithoutCartesiaKey as Record<string, unknown>).CARTESIA_API_KEY;
    const env = {
      ...envWithoutCartesiaKey,
      VOICE_TTS_PROVIDER: 'inworld',
    };

    const result = envSchema.safeParse(env);

    expect(result.success).toBe(false);
    if (!result.success) {
      const missingInworldKey = result.error.issues.some(
        (issue) =>
          issue.path.join('.') === 'INWORLD_API_KEY' &&
          issue.message.includes('INWORLD_API_KEY'),
      );
      expect(missingInworldKey).toBe(true);
    }
  });
});
