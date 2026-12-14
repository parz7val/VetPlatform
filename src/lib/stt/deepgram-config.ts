// Single source of truth for every Deepgram-specific parameter. A wrong
// model/param is a one-line fix here, not a redesign across the STT plane.
//
// Values marked MEASURED come from the empirical spike run against the real
// Deepgram account on 2026-07-13 (see engram architecture/deepgram-billing-spike).
// Everything else is a documented, reversible default.

export const DEEPGRAM_WS_URL = 'wss://api.deepgram.com/v1/listen'
export const DEEPGRAM_GRANT_URL = 'https://api.deepgram.com/v1/auth/grant'

// MEASURED: /auth/grant works with a Member-scoped key; ttl_seconds 1-3600.
// A 1h TTL covers a full consult with a single mint.
export const DEEPGRAM_TOKEN_TTL_SECONDS = 3600

// Spend-ceiling breaker for POST /api/ai/transcription-token — a single 1h
// token normally covers a whole consult, so a legitimate session should
// never come close to either cap. These exist to bound a reconnect loop or
// deliberate abuse, not to constrain normal usage. See
// supabase/migrations/0007_transcription_token_grants.sql for the mint log
// these are counted against; the route fails OPEN if that table is missing.
export const MAX_TOKEN_GRANTS_PER_APPOINTMENT_PER_HOUR = 20
export const MAX_TOKEN_GRANTS_PER_APPOINTMENT_PER_DAY = 60

// Cost optimization: a Redis cache lets a reconnect storm (buggy client,
// flaky network) reuse the still-valid Deepgram grant instead of minting a
// fresh one on every reconnect — see POST /api/ai/transcription-token. A
// cached grant is only served while its REMAINING lifetime exceeds this
// safety margin; below that, a fresh mint is forced so the client is never
// handed a token that expires before it can meaningfully use/renew it. Also
// used as the TTL trim on write: the cache entry is stored for
// (DEEPGRAM_TOKEN_TTL_SECONDS - this margin), so a cache read never race
// against Redis expiring the key a moment before the token itself expires.
export const DEEPGRAM_GRANT_CACHE_MIN_REMAINING_SECONDS = 300

// MEASURED: billing is per audio SUBMITTED, not socket uptime. KeepAlive-only
// survived 5min/75 pings with zero audio billed. Docs say send every 3-5s;
// the 10s idle timeout triggers NET-0001, so we ping well inside that window.
export const KEEPALIVE_INTERVAL_MS = 4000

export const DEEPGRAM_STREAMING_PARAMS = {
  model: 'nova-2',
  language: 'es',
  interim_results: true,
  vad_events: true,
  endpointing: 300,
  utterance_end_ms: 1000,
  smart_format: true,
  punctuate: true,
  encoding: 'linear16',
  channels: 1,
} as const

/**
 * Builds the Deepgram streaming query string. `sampleRate` MUST be the
 * AudioContext's actual runtime sample rate (browsers may ignore the
 * requested rate), never a hardcoded constant — a mismatch here corrupts
 * the decoded audio on Deepgram's end.
 *
 * `diarize` is modality-conditional (presencial only — see
 * src/lib/stt/deepgram-engine.ts). Omitted entirely (not even `false`) when
 * falsy so the videollamada query stays BYTE-IDENTICAL to the shipped
 * slice-1 params — no new key ever appears in that path.
 */
export function buildDeepgramQuery(sampleRate: number, extraKeyterms?: string[], diarize?: boolean): string {
  const params = new URLSearchParams({
    model: DEEPGRAM_STREAMING_PARAMS.model,
    language: DEEPGRAM_STREAMING_PARAMS.language,
    interim_results: String(DEEPGRAM_STREAMING_PARAMS.interim_results),
    vad_events: String(DEEPGRAM_STREAMING_PARAMS.vad_events),
    endpointing: String(DEEPGRAM_STREAMING_PARAMS.endpointing),
    utterance_end_ms: String(DEEPGRAM_STREAMING_PARAMS.utterance_end_ms),
    smart_format: String(DEEPGRAM_STREAMING_PARAMS.smart_format),
    punctuate: String(DEEPGRAM_STREAMING_PARAMS.punctuate),
    encoding: DEEPGRAM_STREAMING_PARAMS.encoding,
    sample_rate: String(sampleRate),
    channels: String(DEEPGRAM_STREAMING_PARAMS.channels),
  })
  if (diarize) params.set('diarize', 'true')
  // `keywords` boosting is nova-2-specific; if the model changes, this must
  // be revisited (nova-3 uses `keyterm` instead — mutually exclusive).
  for (const term of extraKeyterms ?? []) params.append('keywords', term)
  return params.toString()
}

// Silence gate tuning — see src/lib/stt/silence-gate.ts for the state machine.
export const RMS_SILENCE_THRESHOLD = 0.015
export const SILENCE_SUSTAIN_MS = 2000
export const PRE_ROLL_MS = 300
export const AUDIO_CHUNK_MS = 250
export const AUDIO_SAMPLE_RATE_HINT = 16000

// No-speech timeout: a silent room (nobody ever speaks) must not stream/bill
// forever — the SENDING->IDLE transition normally requires a speech_final,
// which never arrives if no utterance ever started. This arm forces IDLE
// after this much time with zero speech signals (RMS above threshold,
// interim results, or SpeechStarted VAD events), independent of speech_final.
export const NO_SPEECH_TIMEOUT_MS = 120 * 1000

// Bounded pre-roll cap while a reconnect (planned or unplanned) is in
// flight — raised above the normal PRE_ROLL_MS*2 cap so mid-utterance audio
// captured during a socket cycle isn't dropped, but still bounded.
export const RECONNECT_PRE_ROLL_CAP_MS = 5000

// Hard session cap — forces a clean stop/reconnect cycle so a forgotten tab
// can't bill audio indefinitely.
export const MAX_STT_SESSION_MS = 90 * 60 * 1000

// Reconnect backoff for a dropped WS (not for the initial connect — that
// falls back to Web Speech immediately, see useSpeechRecognition.ts).
export const RECONNECT_BASE_MS = 500
export const RECONNECT_MAX_MS = 30000
export const RECONNECT_MAX_ATTEMPTS = 10
