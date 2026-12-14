// Impure Deepgram streaming engine: mic capture -> linear16/mono PCM ->
// WS -> TranscriptEntry. Never touches the video call's MediaStream — it
// only ever calls getUserMedia() for its own capture, so the video plane
// stays structurally irrelevant to transcription.
//
// Capture uses a ScriptProcessorNode (not AudioWorklet) — deprecated but
// zero-dependency (no separate static asset to serve/addModule) and
// universally supported. This is a documented, reversible simplification;
// swapping to AudioWorklet later is a capture-layer-only change.

import {
  DEEPGRAM_WS_URL, KEEPALIVE_INTERVAL_MS, MAX_STT_SESSION_MS,
  RECONNECT_BASE_MS, RECONNECT_MAX_MS, RECONNECT_MAX_ATTEMPTS,
  AUDIO_SAMPLE_RATE_HINT, PRE_ROLL_MS, RECONNECT_PRE_ROLL_CAP_MS, buildDeepgramQuery,
} from './deepgram-config'
import { VET_KEYTERMS } from './vet-keyterms'
import { initialGateState, nextState, didResumeFromSilence, type GateState } from './silence-gate'
import { splitFinalBySpeaker, type DiarizedWord } from './segment-splitter'
import { initialMapperState, nextMapperState, mapIndexToRole, type MapperState } from './speaker-mapper'
import type { EngineCallbacks, EngineHandle, TranscriptEntry } from './engine-types'

function nowTimestamp(date: Date = new Date()): string {
  return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}:${date.getSeconds().toString().padStart(2, '0')}`
}

/**
 * F9: a single diarized final can split into several segments (see
 * segment-splitter.ts) that would otherwise all share the same
 * second-precision `nowTimestamp()`, making them indistinguishable in the
 * UI and — worse — in `spoken_at` sort order once persisted. Adds
 * millisecond precision so consecutive split segments sort strictly by
 * text comparison (fixed-width zero-padded fields), while staying a
 * superset/prefix-compatible format of the plain "HH:MM:SS" used
 * elsewhere (a shorter string always sorts before a longer one sharing the
 * same prefix, so mixing both formats across rows still orders correctly).
 */
function nowTimestampMs(date: Date): string {
  return `${nowTimestamp(date)}.${date.getMilliseconds().toString().padStart(3, '0')}`
}

function computeRms(samples: Float32Array): number {
  let sum = 0
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i]
  return Math.sqrt(sum / samples.length)
}

function floatTo16BitPCM(samples: Float32Array): Int16Array {
  const out = new Int16Array(samples.length)
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff
  }
  return out
}

/** Duck-typed check — getUserMedia rejects with a DOMException named NotAllowedError on permission denial. */
function isPermissionDeniedError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { name?: string }).name === 'NotAllowedError'
}

export interface DeepgramEngineOptions {
  appointmentId: string
  role: 'vet' | 'owner'
  /**
   * Presencial-only: requests Deepgram diarization and routes finals
   * through the segment-splitter + speaker-mapper instead of the fixed
   * `role`. Videollamada MUST pass `false` (or omit) so the streaming
   * query stays byte-identical to the shipped slice-1 params.
   */
  diarize?: boolean
  /**
   * F11: the hook recreates the engine on enable toggles (e.g. wrap-up
   * dictation resume) — without this, a freshly constructed mapper always
   * starts un-inverted, silently discarding a vet's prior ⇄ correction.
   * The hook persists the vet's invert preference across recreations (a
   * ref, not component state) and passes it back in here.
   */
  initialInverted?: boolean
}

export function createDeepgramEngine(opts: DeepgramEngineOptions, callbacks: EngineCallbacks): EngineHandle {
  const { appointmentId, role, diarize = false, initialInverted = false } = opts

  let ws: WebSocket | null = null
  let audioCtx: AudioContext | null = null
  let micStream: MediaStream | null = null
  let sourceNode: MediaStreamAudioSourceNode | null = null
  let processorNode: ScriptProcessorNode | null = null
  let silentGain: GainNode | null = null

  let gateState: GateState = initialGateState()
  // Presencial diarization only — unused (and harmless) when diarize=false.
  let mapperState: MapperState = initialMapperState(initialInverted)
  let preRollChunks: Int16Array[] = []
  let preRollDurationMs = 0

  let manualPaused = false
  let stoppedIntentionally = false
  // Set when the session cap fully stops the engine — distinguishes an
  // auto-stop that requires an explicit resume() (full restart) from a plain
  // manual pause (which keeps mic/socket alive). See scheduleSessionCap()/resume().
  let sessionCapped = false
  // Set right before a deliberate close (token renewal / session cap) so
  // handleClose() knows not to treat it as an error or burn backoff.
  let plannedClose = false
  // True while a reconnect (planned or unplanned) is in flight — raises the
  // pre-roll cap so mid-utterance audio isn't dropped during the gap.
  let reconnecting = false
  let reconnectAttempts = 0
  let currentInterimId: string | null = null

  let keepAliveTimer: ReturnType<typeof setInterval> | null = null
  let renewalTimer: ReturnType<typeof setTimeout> | null = null
  let sessionCapTimer: ReturnType<typeof setTimeout> | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null

  async function fetchToken(): Promise<{ access_token: string; expires_in: number }> {
    const res = await fetch('/api/ai/transcription-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appointmentId }),
    })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      throw new Error(body.error || `transcription-token request failed (${res.status})`)
    }
    return res.json()
  }

  function startKeepAlive() {
    if (keepAliveTimer) return
    keepAliveTimer = setInterval(() => {
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'KeepAlive' }))
    }, KEEPALIVE_INTERVAL_MS)
  }

  function stopKeepAlive() {
    if (keepAliveTimer) {
      clearInterval(keepAliveTimer)
      keepAliveTimer = null
    }
  }

  function pushPreRoll(chunk: Int16Array, chunkMs: number) {
    preRollChunks.push(chunk)
    preRollDurationMs += chunkMs
    const cap = reconnecting ? RECONNECT_PRE_ROLL_CAP_MS : PRE_ROLL_MS * 2
    while (preRollDurationMs > cap && preRollChunks.length > 1) {
      const dropped = preRollChunks.shift()!
      preRollDurationMs -= chunkMs
      void dropped
    }
  }

  function clearPreRoll() {
    preRollChunks = []
    preRollDurationMs = 0
  }

  function flushPreRoll() {
    if (!ws || ws.readyState !== WebSocket.OPEN) return
    for (const chunk of preRollChunks) ws.send(chunk.buffer)
    clearPreRoll()
  }

  function sendCloseStream() {
    if (ws?.readyState === WebSocket.OPEN) {
      try { ws.send(JSON.stringify({ type: 'CloseStream' })) } catch { /* noop */ }
    }
  }

  function handleAudioProcess(event: AudioProcessingEvent) {
    const input = event.inputBuffer.getChannelData(0)
    const chunkMs = (input.length / (audioCtx?.sampleRate ?? AUDIO_SAMPLE_RATE_HINT)) * 1000
    const pcm = floatTo16BitPCM(input)

    if (manualPaused) {
      // Privacy: never capture audio while manually paused, not even into
      // the pre-roll buffer — see pause()/resume(). This must be checked
      // before the `!ws` pre-roll branch: if the user pauses while
      // connectSocket() is still in flight (ws still null), audio must be
      // discarded here, not buffered for connectSocket()'s flushPreRoll().
      startKeepAlive()
      return
    }

    if (!ws) {
      // Socket not created yet (connectSocket() still in flight) — buffer
      // instead of dropping so the first words of the consult aren't clipped.
      pushPreRoll(pcm, chunkMs)
      return
    }

    const rms = computeRms(input)
    const now = performance.now()
    const next = nextState(gateState, { type: 'rms', level: rms, now })
    const resumed = didResumeFromSilence(gateState, next)
    gateState = next

    if (gateState.status === 'SENDING') {
      if (ws.readyState === WebSocket.OPEN) {
        if (resumed) flushPreRoll()
        stopKeepAlive()
        ws.send(pcm.buffer)
      } else {
        // Socket not open (reconnect in flight, planned or not) — never
        // silently drop mid-utterance audio; buffer and flush on reopen.
        pushPreRoll(pcm, chunkMs)
      }
    } else {
      pushPreRoll(pcm, chunkMs)
      startKeepAlive()
    }
  }

  /** Majority speaker index across an interim's words — provisional labeling only, never mutates mapperState. */
  function dominantWordSpeakerIndex(words: DiarizedWord[]): number {
    const counts = new Map<number, number>()
    for (const w of words) {
      // speaker can be null/undefined at runtime (observed live) — never
      // let a non-numeric index win; mapIndexToRole would treat it as an
      // unknown third speaker anyway, but NaN/null keys corrupt the count.
      if (typeof w.speaker !== 'number' || !Number.isFinite(w.speaker)) continue
      counts.set(w.speaker, (counts.get(w.speaker) ?? 0) + 1)
    }
    // All words unlabeled → -1: an index the mapper has never established,
    // which mapIndexToRole folds to the current provisional mapping's
    // non-vet side ('owner') or provisional vet when nothing is known yet.
    let best = -1
    let bestCount = -1
    for (const [idx, count] of counts) {
      if (count > bestCount) { best = idx; bestCount = count }
    }
    return best
  }

  /** Presencial diarize path: finals split into per-speaker segments (own entry each); interims labeled provisionally, never tallied. */
  function emitDiarizedEntries(isFinal: boolean, words: DiarizedWord[], text: string) {
    if (isFinal) {
      const segments = splitFinalBySpeaker(words)
      // Observed live: Deepgram intermittently emits finals whose words ALL
      // carry speaker:null even with diarize on — the splitter cannot form
      // any segment from those. Emit the full text as a single entry labeled
      // by the current dominant mapping instead of silently losing it.
      if (segments.length === 0) {
        callbacks.onEntry({
          id: crypto.randomUUID(),
          timestamp: nowTimestamp(),
          speaker: mapIndexToRole(mapperState, dominantWordSpeakerIndex(words)),
          text,
          interim: false,
        })
        currentInterimId = null
        return
      }
      // F9: a single "Results" final can carry >1 segment (interleaved
      // speakers) — all of them arrive in the same handleMessage() call, so
      // a single `nowTimestamp()` call would give them all the exact same
      // second-precision timestamp (identical, unordered rows once
      // persisted). Anchor to the wall-clock moment this final was
      // received (its LAST segment's audio effectively just finished) and
      // walk backwards using each segment's own audio-relative `startMs`
      // offset from the final segment's `endMs`, so segments sort strictly
      // by their real speaking order. Only applied when there is more than
      // one segment — the overwhelmingly common single-segment case keeps
      // the plain "HH:MM:SS" format exactly as before.
      const finalArrival = new Date()
      const multiSegment = segments.length > 1
      const lastEndMs = segments[segments.length - 1]?.endMs ?? 0
      for (const seg of segments) {
        mapperState = nextMapperState(mapperState, {
          type: 'segment',
          speakerIndex: seg.speakerIndex,
          durationMs: seg.endMs - seg.startMs,
          wordCount: seg.wordCount,
        })
        const timestamp = multiSegment
          ? nowTimestampMs(new Date(finalArrival.getTime() + (seg.startMs - lastEndMs)))
          : nowTimestamp(finalArrival)
        const entry: TranscriptEntry = {
          id: crypto.randomUUID(),
          timestamp,
          // KNOWN LIMITATION (v1) — F4: this label is frozen at emission
          // time using whatever the mapper resolves RIGHT NOW. Before
          // establishment locks, the provisional dominant/vet index can
          // still shift as more speech is observed, so early segments for
          // the SAME physical speaker may end up carrying different role
          // labels than later ones from that same person. Not fixed here —
          // accepted for v1 (see openspec design.md).
          speaker: mapIndexToRole(mapperState, seg.speakerIndex),
          text: seg.text,
          interim: false,
        }
        callbacks.onEntry(entry)
      }
    } else {
      const dominantIdx = dominantWordSpeakerIndex(words)
      const entryId = (currentInterimId ??= crypto.randomUUID())
      const entry: TranscriptEntry = {
        id: entryId,
        timestamp: nowTimestamp(),
        speaker: mapIndexToRole(mapperState, dominantIdx),
        text: `${text}...`,
        interim: true,
      }
      callbacks.onEntry(entry)
    }
  }

  function handleMessage(event: MessageEvent) {
    let msg: any
    try { msg = JSON.parse(event.data) } catch { return }
    const now = performance.now()

    if (msg.type === 'Results') {
      const alt = msg.channel?.alternatives?.[0]
      const text = (alt?.transcript ?? '').trim()
      const isFinal = !!msg.is_final
      const words: DiarizedWord[] | undefined = alt?.words

      if (text) {
        if (diarize && words && words.length > 0) {
          emitDiarizedEntries(isFinal, words, text)
        } else {
          const entryId = isFinal ? crypto.randomUUID() : (currentInterimId ??= crypto.randomUUID())
          const entry: TranscriptEntry = {
            id: entryId,
            timestamp: nowTimestamp(),
            speaker: role,
            text: isFinal ? text : `${text}...`,
            interim: !isFinal,
          }
          callbacks.onEntry(entry)
        }
        if (isFinal) currentInterimId = null
      }

      gateState = msg.speech_final
        ? nextState(gateState, { type: 'speech_final', now })
        : nextState(gateState, { type: 'interim', now })
    } else if (msg.type === 'UtteranceEnd') {
      gateState = nextState(gateState, { type: 'speech_final', now })
    } else if (msg.type === 'SpeechStarted') {
      gateState = nextState(gateState, { type: 'speech_started', now })
    }
  }

  function scheduleRenewal(expiresInSeconds: number) {
    if (renewalTimer) clearTimeout(renewalTimer)
    const delayMs = Math.max((expiresInSeconds - 120) * 1000, 5000)
    renewalTimer = setTimeout(() => {
      // Planned token renewal — not an error. Tell Deepgram to finalize the
      // tail before closing, and let handleClose() reconnect without
      // burning backoff or flashing 'error' at the UI.
      plannedClose = true
      reconnecting = true
      sendCloseStream()
      try { ws?.close() } catch { /* noop */ }
    }, delayMs)
  }

  function scheduleSessionCap() {
    if (sessionCapTimer) clearTimeout(sessionCapTimer)
    sessionCapTimer = setTimeout(() => {
      // Hard cost control: stop for real, not cycle forever. A forgotten tab
      // must stop billing — resuming afterwards requires an explicit
      // resume() call, which does a full restart (see resume()).
      console.warn('[deepgram-engine] MAX_STT_SESSION_MS reached — stopping (requires explicit resume())')
      sessionCapped = true
      stoppedIntentionally = true
      if (renewalTimer) clearTimeout(renewalTimer)
      if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null }
      stopKeepAlive()
      sendCloseStream()
      try { ws?.close() } catch { /* noop */ }
      ws = null
      stopAudioGraph()
      callbacks.onStateChange('paused')
    }, MAX_STT_SESSION_MS)
  }

  function scheduleReconnect() {
    if (stoppedIntentionally) return
    if (reconnectAttempts >= RECONNECT_MAX_ATTEMPTS) {
      callbacks.onFatal?.('Deepgram reconnect attempts exhausted')
      stop()
      return
    }
    const delay = Math.min(RECONNECT_BASE_MS * 2 ** reconnectAttempts, RECONNECT_MAX_MS)
    reconnectAttempts++
    if (reconnectTimer) clearTimeout(reconnectTimer)
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      connectSocket().catch(() => scheduleReconnect())
    }, delay)
  }

  function handleClose() {
    stopKeepAlive()
    if (stoppedIntentionally) return

    if (plannedClose) {
      // Deliberate close (renewal/session-cap) — already re-armed by the
      // scheduler; reconnect immediately without burning backoff or
      // surfacing 'error'. reconnecting stays true (set at schedule time)
      // so mid-flight audio keeps buffering with the raised pre-roll cap.
      plannedClose = false
      connectSocket().catch(() => scheduleReconnect())
      return
    }

    // Unplanned close — clear the stale renewal timer scheduled against the
    // now-dead socket so it can't fire mid-reconnect and set
    // plannedClose=true against a socket with no close handler, which would
    // misclassify the NEXT genuine failure as planned. (sessionCapTimer is
    // intentionally left running — it's an absolute session-length deadline
    // that must survive reconnects, not tied to the current socket/token.)
    if (renewalTimer) { clearTimeout(renewalTimer); renewalTimer = null }

    callbacks.onStateChange('error')
    reconnecting = true
    scheduleReconnect()
  }

  async function connectSocket(): Promise<void> {
    if (stoppedIntentionally) throw new Error('stt-engine: stop() called before connect')

    const { access_token, expires_in } = await fetchToken()
    if (stoppedIntentionally) throw new Error('stt-engine: stop() called during token fetch')

    const sampleRate = audioCtx?.sampleRate ?? AUDIO_SAMPLE_RATE_HINT
    const query = buildDeepgramQuery(sampleRate, VET_KEYTERMS, diarize)
    const socket = new WebSocket(`${DEEPGRAM_WS_URL}?${query}`, ['bearer', access_token])
    ws = socket

    await new Promise<void>((resolve, reject) => {
      const onOpen = () => { cleanup(); resolve() }
      const onError = () => { cleanup(); reject(new Error('Deepgram WebSocket failed to open')) }
      function cleanup() {
        socket.removeEventListener('open', onOpen)
        socket.removeEventListener('error', onError)
      }
      socket.addEventListener('open', onOpen)
      socket.addEventListener('error', onError)
    })

    if (stoppedIntentionally) {
      try { socket.close() } catch { /* noop */ }
      ws = null
      throw new Error('stt-engine: stop() called while socket was opening')
    }

    // Raw Deepgram speaker indices reset on every new socket — re-establish
    // the mapper against the new indices, but the invert flag survives (see
    // speaker-mapper.ts#nextMapperState 'reconnect'). Keyed only on
    // `diarize`, NOT on `reconnecting`: the session-cap resume() path calls
    // start(), which clears `reconnecting` to false BEFORE connectSocket()
    // runs, so a `reconnecting`-gated check here is silently skipped on that
    // path and a fresh socket's raw indices would be scored against a stale
    // mapperState (tallies/lock) from the torn-down session. Resetting on
    // every socket, including the very first connect, is harmless — the
    // mapper is already empty then, and `inverted` is always preserved.
    // (F10/B6 — see openspec design.md.)
    //
    // KNOWN LIMITATION (v1) — F3: a reconnect this far into a long consult
    // (e.g. the ~58min token-renewal reconnect) re-runs establishment from
    // scratch against the new socket's indices. If Deepgram's own internal
    // diarization index assignment order differs on the new socket, this
    // reset can silently flip which raw index maps to 'vet' going forward
    // — and the vet's global ⇄ control can only invert the WHOLE session's
    // labels, not just the suffix after the reconnect. Not fixed here —
    // accepted for v1 (see openspec design.md).
    if (diarize) {
      mapperState = nextMapperState(mapperState, { type: 'reconnect' })
    }
    reconnectAttempts = 0
    reconnecting = false
    plannedClose = false
    callbacks.onStateChange(manualPaused ? 'paused' : 'listening')
    socket.addEventListener('message', handleMessage)
    socket.addEventListener('close', handleClose)
    scheduleRenewal(expires_in)
    // Privacy: never transmit buffered audio if the user paused while this
    // connect (initial or reconnect) was in flight — see handleAudioProcess().
    if (!manualPaused) flushPreRoll()
  }

  async function start(): Promise<void> {
    stoppedIntentionally = false
    sessionCapped = false
    plannedClose = false
    reconnecting = false
    gateState = initialGateState(performance.now())

    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (err) {
      if (isPermissionDeniedError(err)) callbacks.onStateChange('denied')
      throw err
    }

    if (stoppedIntentionally) {
      // stop() raced us while getUserMedia() was pending — release immediately.
      stream.getTracks().forEach((t) => t.stop())
      return
    }
    micStream = stream

    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
      audioCtx = new AudioCtx({ sampleRate: AUDIO_SAMPLE_RATE_HINT })
      sourceNode = audioCtx.createMediaStreamSource(micStream)
      processorNode = audioCtx.createScriptProcessor(4096, 1, 1)
      processorNode.onaudioprocess = handleAudioProcess
      // A silent gain node keeps the graph "pulled" (processor fires reliably)
      // without producing an audible mic monitor / feedback loop.
      silentGain = audioCtx.createGain()
      silentGain.gain.value = 0
      sourceNode.connect(processorNode)
      processorNode.connect(silentGain)
      silentGain.connect(audioCtx.destination)

      if (stoppedIntentionally) {
        stopAudioGraph()
        return
      }

      await connectSocket() // throws -> caller falls back to Web Speech

      if (stoppedIntentionally) {
        try { ws?.close() } catch { /* noop */ }
        ws = null
        stopAudioGraph()
        return
      }

      scheduleSessionCap()
    } catch (err) {
      // Partial acquisition (audio graph and/or socket) must never leak on
      // throw — the caller (useSpeechRecognition) falls back to Web Speech.
      stopAudioGraph()
      try { ws?.close() } catch { /* noop */ }
      ws = null
      throw err
    }
  }

  function stopAudioGraph() {
    try { processorNode?.disconnect() } catch { /* noop */ }
    try { sourceNode?.disconnect() } catch { /* noop */ }
    try { silentGain?.disconnect() } catch { /* noop */ }
    try { audioCtx?.close() } catch { /* noop */ }
    micStream?.getTracks().forEach((t) => t.stop())
    processorNode = null
    sourceNode = null
    silentGain = null
    audioCtx = null
    micStream = null
  }

  function stop() {
    stoppedIntentionally = true
    if (renewalTimer) clearTimeout(renewalTimer)
    if (sessionCapTimer) clearTimeout(sessionCapTimer)
    if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null }
    stopKeepAlive()
    try { ws?.close() } catch { /* noop */ }
    ws = null
    stopAudioGraph()
  }

  function pause() {
    manualPaused = true
    clearPreRoll()
    callbacks.onStateChange('paused')
  }

  function resume() {
    if (sessionCapped) {
      // The session cap fully tore the engine down — a real restart is
      // required, not just flipping the manual-pause flag.
      sessionCapped = false
      manualPaused = false
      clearPreRoll()
      start().catch((err) => {
        callbacks.onFatal?.(err instanceof Error ? err.message : 'Deepgram resume-after-session-cap failed')
      })
      return
    }
    manualPaused = false
    clearPreRoll()
    callbacks.onStateChange('listening')
  }

  function invertSpeakers() {
    mapperState = nextMapperState(mapperState, { type: 'invert' })
  }

  return { start, stop, pause, resume, invertSpeakers }
}
