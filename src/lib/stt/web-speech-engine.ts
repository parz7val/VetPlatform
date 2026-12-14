// Legacy Web Speech API engine — extracted verbatim (imperative shape) from
// the pre-Deepgram useSpeechRecognition.ts. Kept alive on purpose: it is the
// fallback when a Deepgram token fetch or the initial WS open fails, so a
// total Deepgram outage is a no-regression from today's behaviour.

import type { EngineCallbacks, EngineHandle, TranscriptEntry } from './engine-types'

export function createWebSpeechEngine(role: 'vet' | 'owner', callbacks: EngineCallbacks): EngineHandle {
  let recognition: any = null
  let isPaused = false
  // Distinct from isPaused: set only by stop() (a real teardown, e.g. the
  // caller unmounted or switched engines) vs pause() (a temporary hold that
  // still expects onend to report 'paused'). Without this, the recognition
  // instance's async onend fires after stop() has already nulled it out and
  // overwrites whatever state the caller moved to afterwards (e.g. 'idle').
  let stopped = false
  let currentInterimId: string | null = null
  let currentState: string = 'idle'

  const setState = (s: Parameters<EngineCallbacks['onStateChange']>[0]) => {
    currentState = s
    callbacks.onStateChange(s)
  }

  function nowTimestamp(): string {
    const now = new Date()
    return `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`
  }

  function start() {
    stopped = false
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRecognition) {
      setState('unsupported')
      return
    }

    recognition = new SpeechRecognition()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = 'es-ES'

    recognition.onstart = () => {
      if (!isPaused) setState('listening')
    }

    recognition.onresult = (event: any) => {
      if (isPaused) return

      let interimTranscript = ''
      let finalTranscript = ''
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) finalTranscript += event.results[i][0].transcript
        else interimTranscript += event.results[i][0].transcript
      }

      const timestamp = nowTimestamp()

      if (finalTranscript.trim()) {
        const finalEntry: TranscriptEntry = {
          id: crypto.randomUUID(),
          timestamp,
          speaker: role,
          text: finalTranscript.trim(),
          interim: false,
        }
        callbacks.onEntry(finalEntry)
        currentInterimId = null
      }

      if (interimTranscript.trim()) {
        if (!currentInterimId) currentInterimId = crypto.randomUUID()
        const interimEntry: TranscriptEntry = {
          id: currentInterimId,
          timestamp,
          speaker: role,
          text: interimTranscript.trim() + '...',
          interim: true,
        }
        callbacks.onEntry(interimEntry)
      }
    }

    recognition.onerror = (event: any) => {
      console.error('[web-speech-engine] error:', event.error)
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') setState('denied')
      else if (event.error !== 'no-speech') setState('error')
    }

    recognition.onend = () => {
      // stop() already fully handled the terminal state — don't let this
      // late async event overwrite it (e.g. the hook already moved to 'idle').
      if (stopped) return
      if (!isPaused && currentState !== 'unsupported' && currentState !== 'error' && currentState !== 'denied') {
        try { recognition.start() } catch { /* might already be started */ }
      } else if (isPaused) {
        setState('paused')
      }
    }

    try {
      recognition.start()
      setState('listening')
    } catch { /* ignore if already started */ }
  }

  function stop() {
    stopped = true
    isPaused = true
    try { recognition?.stop() } catch { /* noop */ }
    recognition = null
  }

  function pause() {
    isPaused = true
    try { recognition?.stop() } catch { /* noop */ }
    setState('paused')
  }

  function resume() {
    isPaused = false
    stopped = false
    if (currentState === 'unsupported') return
    try { recognition?.start() } catch { /* ignore if already started */ }
    setState('listening')
  }

  // Web Speech cannot diarize — presencial sessions using this fallback
  // degrade to a single fixed role. Satisfies the shared EngineHandle
  // contract without pretending to support speaker separation.
  function invertSpeakers() { /* no-op — Web Speech engine cannot diarize */ }

  return { start, stop, pause, resume, invertSpeakers }
}
