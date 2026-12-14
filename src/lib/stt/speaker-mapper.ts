// Pure state machine mapping raw Deepgram diarize speaker indices (reset on
// every new socket) to the frozen `'vet' | 'owner'` UI contract. Same
// immutable-state convention as silence-gate.ts: no DOM, no WS, no timers —
// the engine feeds it segment observations and reads roles back.
//
// Heuristic (see openspec design.md for the full writeup):
//  - Dominant speaker = max cumulative FINAL speech duration; falls back to
//    word count on a duration tie (or when both are zero).
//  - Exact ties fall back further to first-seen == 'vet'.
//  - Establishment LOCKS once ~20s of accumulated final audio has been
//    observed — the vet index is frozen at that point. After lock, ONLY an
//    explicit 'invert' event changes the mapping; segments keep being
//    tallied but never re-trigger the dominance computation.
//  - Any index other than the resolved vet index folds to 'owner' — this
//    naturally covers a 3rd+ speaker index without a 3rd role and without
//    crashing.
//  - 'invert' toggles a flag applied on top of the base role — it survives
//    reconnect.
//  - 'reconnect' clears tallies/first-seen/lock (raw indices reset on a new
//    socket) but PRESERVES the inverted flag.

export const ESTABLISHMENT_LOCK_MS = 20_000

export interface SpeakerTally {
  durationMs: number
  wordCount: number
}

export interface MapperState {
  tallies: Record<number, SpeakerTally>
  /** Order raw speaker indices were first observed via a 'segment' event — drives the first-seen tie-break. */
  firstSeenOrder: number[]
  totalDurationMs: number
  /** Frozen vet index once establishment locks; null while still dynamic. */
  lockedVetIndex: number | null
  inverted: boolean
}

export type MapperEvent =
  | { type: 'segment'; speakerIndex: number; durationMs: number; wordCount: number }
  | { type: 'invert' }
  | { type: 'reconnect' }

export function initialMapperState(inverted = false): MapperState {
  return { tallies: {}, firstSeenOrder: [], totalDurationMs: 0, lockedVetIndex: null, inverted }
}

/** `establishmentLockMs` is injectable purely for testing — production callers should omit it. */
export function nextMapperState(
  state: MapperState,
  event: MapperEvent,
  establishmentLockMs: number = ESTABLISHMENT_LOCK_MS
): MapperState {
  switch (event.type) {
    case 'segment': {
      const prev = state.tallies[event.speakerIndex] ?? { durationMs: 0, wordCount: 0 }
      const tallies: Record<number, SpeakerTally> = {
        ...state.tallies,
        [event.speakerIndex]: {
          durationMs: prev.durationMs + Math.max(0, event.durationMs),
          wordCount: prev.wordCount + Math.max(0, event.wordCount),
        },
      }
      const firstSeenOrder = state.firstSeenOrder.includes(event.speakerIndex)
        ? state.firstSeenOrder
        : [...state.firstSeenOrder, event.speakerIndex]
      const totalDurationMs = state.totalDurationMs + Math.max(0, event.durationMs)

      let lockedVetIndex = state.lockedVetIndex
      const next: MapperState = { tallies, firstSeenOrder, totalDurationMs, lockedVetIndex, inverted: state.inverted }
      // No-auto-remap-after-lock: only compute (and freeze) the dominant
      // index the FIRST time the establishment threshold is crossed.
      // F7/B5: a single talker must never lock, however long they speak —
      // establishment requires a SECOND distinct speaker index to have been
      // observed before the cumulative-time threshold can freeze anything.
      if (lockedVetIndex === null && firstSeenOrder.length >= 2 && totalDurationMs >= establishmentLockMs) {
        lockedVetIndex = computeDominantIndex(next)
        next.lockedVetIndex = lockedVetIndex
      }
      return next
    }
    case 'invert':
      return { ...state, inverted: !state.inverted }
    case 'reconnect':
      // Raw indices reset on every new Deepgram socket — tallies/lock are
      // meaningless across a reconnect. `inverted` is a vet-driven UI
      // correction and MUST survive it.
      return { tallies: {}, firstSeenOrder: [], totalDurationMs: 0, lockedVetIndex: null, inverted: state.inverted }
  }
}

function compareTally(a: SpeakerTally, b: SpeakerTally): number {
  if (a.durationMs !== b.durationMs) return a.durationMs - b.durationMs
  return a.wordCount - b.wordCount
}

/**
 * Returns null when no segment has been observed yet. Ties resolve to the
 * first-seen index. Only the first TWO distinct first-seen indices are ever
 * eligible to be the dominant (vet) index — a 3rd+ diarize index must fold
 * to 'owner' unconditionally, even if it accumulates more speech than
 * either of the first two (e.g. a diarization split artifact), never
 * "winning" the vet slot.
 */
function computeDominantIndex(state: MapperState): number | null {
  const candidates = state.firstSeenOrder.slice(0, 2)
  if (candidates.length === 0) return null
  let best = candidates[0]
  for (let i = 1; i < candidates.length; i++) {
    const idx = candidates[i]
    if (compareTally(state.tallies[idx], state.tallies[best]) > 0) best = idx
    // <= 0 (including an exact tie) keeps the earlier-seen `best` — first-seen wins ties.
  }
  return best
}

/**
 * Pure read: resolves a raw speaker index to a role. Never returns
 * undefined — an index with zero prior observations (e.g. an interim
 * before any final) defaults to 'vet' (single-speaker-so-far default),
 * subject to the current `inverted` flag. Any index that is not the
 * resolved vet index folds to 'owner', which is what makes a 3rd+ speaker
 * index safe (no 3rd role, no crash).
 *
 * F6/B4: `inverted` only ever swaps the two ESTABLISHED humans (the vet
 * index and, once observed, the other first-seen candidate). A 3rd+/
 * unestablished index is never one of those two — it must fold straight to
 * 'owner' (the "Tutor" UI label) REGARDLESS of `inverted`. Naively computing
 * `base` as "not vetIndex => owner" and then unconditionally flipping it
 * would promote diarization noise to 'vet' after a single ⇄ click, which is
 * exactly the bug this guards against.
 */
export function mapIndexToRole(state: MapperState, speakerIndex: number): 'vet' | 'owner' {
  const candidates = state.firstSeenOrder.slice(0, 2)
  const vetIndex = state.lockedVetIndex ?? computeDominantIndex(state) ?? speakerIndex
  // Before any candidate has been observed, `vetIndex` self-resolves to
  // whatever index is being queried (see the `?? speakerIndex` fallback
  // above), so every query is "established" by construction. Once the
  // first (and, once seen, the second) candidate is known, only those
  // count as established.
  const isEstablished = candidates.length === 0 || candidates.includes(speakerIndex)
  if (!isEstablished) return 'owner'
  const base: 'vet' | 'owner' = speakerIndex === vetIndex ? 'vet' : 'owner'
  if (!state.inverted) return base
  return base === 'vet' ? 'owner' : 'vet'
}
