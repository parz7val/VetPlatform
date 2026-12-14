// Shared contract between the two interchangeable STT engines (Deepgram and
// the Web Speech fallback). Plain imperative objects, not hooks — this lets
// useSpeechRecognition.ts pick one at runtime without violating the rules of
// hooks (you cannot conditionally call a custom hook).

export type SpeechState = 'idle' | 'listening' | 'paused' | 'unsupported' | 'denied' | 'error'

export interface TranscriptEntry {
  id: string
  timestamp: string
  speaker: 'vet' | 'owner'
  text: string
  interim?: boolean
}

export interface EngineCallbacks {
  onStateChange: (state: SpeechState) => void
  onEntry: (entry: TranscriptEntry) => void
  /** Deepgram engine only: reconnect attempts exhausted — caller should fall back. */
  onFatal?: (reason: string) => void
}

export interface EngineHandle {
  /** May reject (e.g. token fetch / initial WS open failure) — caller decides fallback. */
  start: () => Promise<void> | void
  stop: () => void
  pause: () => void
  resume: () => void
  /**
   * Presencial diarization only: flips the live speaker-mapper's vet/owner
   * assignment for FUTURE entries. Does not relabel entries already
   * emitted — that retroactive swap is the caller's (hook's) job. No-op on
   * engines that cannot diarize (e.g. Web Speech).
   */
  invertSpeakers: () => void
}
