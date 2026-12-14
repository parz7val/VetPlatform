// Pure cost-control state machine. SENDING→IDLE requires BOTH sustained
// sub-threshold RMS AND a speech_final/UtteranceEnd — condition (b) is what
// makes "never clip mid-utterance" structural, not a hope. No DOM, no WS,
// no timers in here — the engine feeds it timestamped events and reacts to
// the returned status.
//
// A second, independent arm covers the "nobody ever speaks" case: if no
// speech signal (RMS above threshold, an interim result, or a SpeechStarted
// VAD event) has been seen for `noSpeechTimeoutMs`, force IDLE even without
// a speech_final. Mid-utterance clipping is impossible here because, by
// definition, no utterance ever started.

import { RMS_SILENCE_THRESHOLD, SILENCE_SUSTAIN_MS, NO_SPEECH_TIMEOUT_MS } from './deepgram-config'

export type GateStatus = 'SENDING' | 'IDLE'

export interface GateState {
  status: GateStatus
  /** ms timestamp when RMS first went sub-threshold, or null while above it */
  silenceSince: number | null
  /** true once a speech_final/UtteranceEnd has been observed during the current silence window */
  speechFinalPending: boolean
  /** ms timestamp of the last speech signal (RMS>=threshold, interim, or speech_started) — drives the no-speech-timeout arm */
  lastSpeechActivityAt: number
}

export type GateEvent =
  | { type: 'rms'; level: number; now: number }
  | { type: 'speech_final'; now: number }
  | { type: 'interim'; now: number }
  | { type: 'speech_started'; now: number }

/** `now` should be the engine's actual start time — drives the no-speech-timeout arm's baseline. */
export function initialGateState(now: number = 0): GateState {
  return { status: 'SENDING', silenceSince: null, speechFinalPending: false, lastSpeechActivityAt: now }
}

/**
 * `sustainMs`/`threshold`/`noSpeechTimeoutMs` are injectable purely for
 * testing — production callers should omit them and use the config defaults.
 */
export function nextState(
  state: GateState,
  event: GateEvent,
  sustainMs: number = SILENCE_SUSTAIN_MS,
  threshold: number = RMS_SILENCE_THRESHOLD,
  noSpeechTimeoutMs: number = NO_SPEECH_TIMEOUT_MS
): GateState {
  switch (event.type) {
    case 'rms': {
      if (event.level >= threshold) {
        // Speech detected — always resume SENDING and reset silence tracking.
        return { status: 'SENDING', silenceSince: null, speechFinalPending: false, lastSpeechActivityAt: event.now }
      }
      const silenceSince = state.silenceSince ?? event.now
      const sustained = event.now - silenceSince >= sustainMs
      const noSpeechTimedOut = event.now - state.lastSpeechActivityAt >= noSpeechTimeoutMs
      const status: GateStatus =
        (sustained && state.speechFinalPending) || noSpeechTimedOut ? 'IDLE' : state.status
      return { status, silenceSince, speechFinalPending: state.speechFinalPending, lastSpeechActivityAt: state.lastSpeechActivityAt }
    }
    case 'speech_final': {
      const next: GateState = { ...state, speechFinalPending: true }
      if (state.silenceSince !== null && event.now - state.silenceSince >= sustainMs) {
        next.status = 'IDLE'
      }
      return next
    }
    case 'interim': {
      // An interim result means Deepgram still sees content — never let it
      // push us into IDLE on its own, and it counts as speech activity.
      return state.status === 'IDLE'
        ? { status: 'SENDING', silenceSince: null, speechFinalPending: false, lastSpeechActivityAt: event.now }
        : { ...state, lastSpeechActivityAt: event.now }
    }
    case 'speech_started': {
      // Deepgram VAD event — also counts as speech activity.
      return state.status === 'IDLE'
        ? { status: 'SENDING', silenceSince: null, speechFinalPending: false, lastSpeechActivityAt: event.now }
        : { ...state, lastSpeechActivityAt: event.now }
    }
  }
}

/** True exactly on the IDLE→SENDING edge — the engine must flush its pre-roll buffer here. */
export function didResumeFromSilence(prev: GateState, next: GateState): boolean {
  return prev.status === 'IDLE' && next.status === 'SENDING'
}
