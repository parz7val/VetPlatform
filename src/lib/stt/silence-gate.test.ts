import { describe, it, expect } from 'vitest'
import { initialGateState, nextState, didResumeFromSilence, type GateState } from './silence-gate'

const SUSTAIN_MS = 2000
const THRESHOLD = 0.02
const NO_SPEECH_TIMEOUT_MS = 120000

describe('silence-gate state machine', () => {
  it('never enters IDLE from sustained silence alone (no speech_final)', () => {
    let state = initialGateState()
    let t = 0
    // 3s of sub-threshold RMS, well past the 2s sustain window, but no speech_final ever arrives.
    for (; t <= 3000; t += 250) {
      state = nextState(state, { type: 'rms', level: 0.001, now: t }, SUSTAIN_MS, THRESHOLD)
    }
    expect(state.status).toBe('SENDING')
  })

  it('transitions SENDING -> IDLE only after sustained silence AND speech_final', () => {
    let state = initialGateState()
    // Speech, then silence begins at t=0.
    state = nextState(state, { type: 'rms', level: 0.001, now: 0 }, SUSTAIN_MS, THRESHOLD)
    expect(state.status).toBe('SENDING') // not sustained yet

    // speech_final arrives mid-silence, before the sustain window closes — must NOT flip yet.
    state = nextState(state, { type: 'speech_final', now: 500 }, SUSTAIN_MS, THRESHOLD)
    expect(state.status).toBe('SENDING')

    // Silence continues past the sustain window with speech_final already pending.
    state = nextState(state, { type: 'rms', level: 0.001, now: 2100 }, SUSTAIN_MS, THRESHOLD)
    expect(state.status).toBe('IDLE')
  })

  it('an interim result during silence never forces IDLE', () => {
    let state = initialGateState()
    state = nextState(state, { type: 'rms', level: 0.001, now: 0 }, SUSTAIN_MS, THRESHOLD)
    state = nextState(state, { type: 'rms', level: 0.001, now: 1000 }, SUSTAIN_MS, THRESHOLD)
    // Interim arrives while silence is accumulating but before speech_final/sustain complete.
    state = nextState(state, { type: 'interim', now: 1200 }, SUSTAIN_MS, THRESHOLD)
    expect(state.status).toBe('SENDING')

    // Even past the sustain window, without speech_final we stay SENDING.
    state = nextState(state, { type: 'rms', level: 0.001, now: 2500 }, SUSTAIN_MS, THRESHOLD)
    expect(state.status).toBe('SENDING')
  })

  it('resuming speech (RMS above threshold) always returns to SENDING and resets silence tracking', () => {
    const state: GateState = { status: 'IDLE', silenceSince: 0, speechFinalPending: true, lastSpeechActivityAt: 0 }
    const next = nextState(state, { type: 'rms', level: 0.5, now: 3000 }, SUSTAIN_MS, THRESHOLD)
    expect(next.status).toBe('SENDING')
    expect(next.silenceSince).toBeNull()
    expect(next.speechFinalPending).toBe(false)
  })

  it('didResumeFromSilence detects exactly the IDLE -> SENDING edge (pre-roll flush trigger)', () => {
    const idle: GateState = { status: 'IDLE', silenceSince: 0, speechFinalPending: true, lastSpeechActivityAt: 0 }
    const sending: GateState = { status: 'SENDING', silenceSince: null, speechFinalPending: false, lastSpeechActivityAt: 0 }
    expect(didResumeFromSilence(idle, sending)).toBe(true)
    expect(didResumeFromSilence(sending, sending)).toBe(false)
    expect(didResumeFromSilence(idle, idle)).toBe(false)
  })

  it('speech_final with no prior silence tracking does not trigger IDLE', () => {
    const state = nextState(initialGateState(), { type: 'speech_final', now: 100 }, SUSTAIN_MS, THRESHOLD)
    expect(state.status).toBe('SENDING')
    expect(state.speechFinalPending).toBe(true)
  })

  describe('no-speech timeout arm (silent room must not stream/bill forever)', () => {
    it('transitions SENDING -> IDLE after the no-speech timeout even with NO speech_final ever observed', () => {
      // A silent room: RMS never crosses threshold, no interim, no speech_started,
      // no speech_final — the short-sustain rule alone could never reach IDLE.
      let state = initialGateState(0)
      state = nextState(state, { type: 'rms', level: 0.001, now: NO_SPEECH_TIMEOUT_MS - 1 }, SUSTAIN_MS, THRESHOLD, NO_SPEECH_TIMEOUT_MS)
      expect(state.status).toBe('SENDING') // not timed out yet

      state = nextState(state, { type: 'rms', level: 0.001, now: NO_SPEECH_TIMEOUT_MS + 1 }, SUSTAIN_MS, THRESHOLD, NO_SPEECH_TIMEOUT_MS)
      expect(state.status).toBe('IDLE')
    })

    it('an interim result resets the no-speech timer (counts as speech activity)', () => {
      let state = initialGateState(0)
      state = nextState(state, { type: 'interim', now: NO_SPEECH_TIMEOUT_MS - 1000 }, SUSTAIN_MS, THRESHOLD, NO_SPEECH_TIMEOUT_MS)
      // Without the reset, this next event alone would already be >= timeout since t=0.
      state = nextState(state, { type: 'rms', level: 0.001, now: NO_SPEECH_TIMEOUT_MS + 500 }, SUSTAIN_MS, THRESHOLD, NO_SPEECH_TIMEOUT_MS)
      expect(state.status).toBe('SENDING') // only ~1500ms since the interim reset the timer
    })

    it('a speech_started VAD event resets the no-speech timer', () => {
      let state = initialGateState(0)
      state = nextState(state, { type: 'speech_started', now: NO_SPEECH_TIMEOUT_MS - 1000 }, SUSTAIN_MS, THRESHOLD, NO_SPEECH_TIMEOUT_MS)
      state = nextState(state, { type: 'rms', level: 0.001, now: NO_SPEECH_TIMEOUT_MS + 500 }, SUSTAIN_MS, THRESHOLD, NO_SPEECH_TIMEOUT_MS)
      expect(state.status).toBe('SENDING')
    })

    it('speech_started while IDLE returns to SENDING (like interim)', () => {
      const idle: GateState = { status: 'IDLE', silenceSince: 0, speechFinalPending: true, lastSpeechActivityAt: 0 }
      const next = nextState(idle, { type: 'speech_started', now: 5000 }, SUSTAIN_MS, THRESHOLD, NO_SPEECH_TIMEOUT_MS)
      expect(next.status).toBe('SENDING')
      expect(next.lastSpeechActivityAt).toBe(5000)
    })

    it('RMS above threshold resets the no-speech timer baseline', () => {
      let state = initialGateState(0)
      state = nextState(state, { type: 'rms', level: 0.5, now: NO_SPEECH_TIMEOUT_MS - 100 }, SUSTAIN_MS, THRESHOLD, NO_SPEECH_TIMEOUT_MS)
      expect(state.lastSpeechActivityAt).toBe(NO_SPEECH_TIMEOUT_MS - 100)
      state = nextState(state, { type: 'rms', level: 0.001, now: NO_SPEECH_TIMEOUT_MS + 50 }, SUSTAIN_MS, THRESHOLD, NO_SPEECH_TIMEOUT_MS)
      expect(state.status).toBe('SENDING') // only 150ms since the last real speech signal
    })
  })
})
