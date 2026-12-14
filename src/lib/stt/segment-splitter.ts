// Pure segmentation of a single Deepgram diarized "Results" message into
// per-speaker contiguous runs. A single is_final result CAN interleave
// words from multiple speakers (diarize:true per-word `speaker` index) —
// this is the ONLY place that splits those runs; everything downstream
// (speaker-mapper, the engine) only ever sees one speaker per segment.
//
// Deepgram sends word timestamps in SECONDS (fractional) on the wire —
// converted to integer milliseconds here so every downstream consumer
// works in a single, unambiguous unit.
//
// Entry id assignment is intentionally NOT done here — id generation stays
// impure in the engine (crypto.randomUUID per segment), keeping this
// module a pure function of its input (see deepgram-engine.ts).

export interface DiarizedWord {
  word: string
  /** Present when smart_format/punctuate produced a formatted form; falls back to `word` when absent. */
  punctuated_word?: string
  speaker: number
  /** seconds, as sent by Deepgram */
  start: number
  /** seconds, as sent by Deepgram */
  end: number
}

export interface Segment {
  speakerIndex: number
  text: string
  startMs: number
  endMs: number
  wordCount: number
}

/**
 * `word.speaker` is typed as `number` but Deepgram (or a malformed/partial
 * payload) can omit it at runtime — never key a tally on `undefined` (F14).
 */
function hasValidSpeaker(w: DiarizedWord): boolean {
  return typeof w.speaker === 'number' && Number.isFinite(w.speaker)
}

/**
 * Splits a final result's word list into one Segment per contiguous
 * same-speaker run, in original order. Empty input yields an empty array;
 * a single-speaker result yields exactly one segment.
 *
 * Words without a numeric `speaker` (F14) are skipped for tally purposes —
 * they never start or key a run on their own — and instead attach to
 * whichever run is currently open, so their text is not lost but they can
 * never corrupt a tally under an `undefined` key. Invalid-speaker words
 * seen BEFORE any valid-speaker word are buffered and prepended to the
 * first run that opens (observed live: Deepgram intermittently emits
 * speaker:null even with diarize on — dropping these words ate the leading
 * words of real utterances). If NO word in the whole result has a valid
 * speaker, the result cannot be split — the caller must fall back to an
 * unsplit entry (see deepgram-engine) so the text is never lost.
 */
export function splitFinalBySpeaker(words: DiarizedWord[]): Segment[] {
  if (words.length === 0) return []

  const segments: Segment[] = []
  let run: DiarizedWord[] = []
  // Leading invalid-speaker words waiting for the first valid run to open.
  let orphans: DiarizedWord[] = []
  // The run's speaker, tracked separately from `run[run.length - 1]` —
  // once an invalid-speaker word has been appended to the run (F14), it
  // becomes the LAST word in `run`, so comparing against its (missing)
  // `speaker` would wrongly split off a new run on the very next
  // valid-speaker word even though nothing actually changed speakers.
  let runSpeaker: number | null = null

  for (const w of words) {
    if (!hasValidSpeaker(w)) {
      if (run.length > 0) run.push(w)
      else orphans.push(w)
      continue
    }
    if (run.length > 0 && w.speaker === runSpeaker) {
      run.push(w)
    } else {
      if (run.length > 0 && runSpeaker !== null) segments.push(buildSegment(run, runSpeaker))
      run = orphans.length > 0 ? [...orphans, w] : [w]
      orphans = []
      runSpeaker = w.speaker
    }
  }
  if (run.length > 0 && runSpeaker !== null) segments.push(buildSegment(run, runSpeaker))

  return segments
}

// `speaker` is passed explicitly: run[0] may be a prepended orphan word
// whose own `speaker` field is missing/null.
function buildSegment(run: DiarizedWord[], speaker: number): Segment {
  return {
    speakerIndex: speaker,
    text: run.map((w) => w.punctuated_word ?? w.word).join(' '),
    startMs: Math.round(run[0].start * 1000),
    endMs: Math.round(run[run.length - 1].end * 1000),
    wordCount: run.length,
  }
}
