import { describe, it, expect } from 'vitest'
import { initialMapperState, nextMapperState, mapIndexToRole, type MapperState } from './speaker-mapper'

const LOCK_MS = 1000 // small threshold for fast, deterministic tests

function segment(state: MapperState, speakerIndex: number, durationMs: number, wordCount = 1): MapperState {
  return nextMapperState(state, { type: 'segment', speakerIndex, durationMs, wordCount }, LOCK_MS)
}

describe('speaker-mapper', () => {
  it('interim/unknown index before any final resolves to a valid role, never undefined (single-speaker-so-far default = vet)', () => {
    const state = initialMapperState()
    expect(mapIndexToRole(state, 0)).toBe('vet')
    // Different unseen index queried independently also defaults to vet —
    // it will correct itself once a real final segment is observed.
    expect(mapIndexToRole(state, 1)).toBe('vet')
  })

  it('second distinct speaker index resolves to owner once observed', () => {
    let state = initialMapperState()
    state = segment(state, 0, 500)
    state = segment(state, 1, 200)
    expect(mapIndexToRole(state, 0)).toBe('vet')
    expect(mapIndexToRole(state, 1)).toBe('owner')
  })

  it('dominance by cumulative FINAL duration decides vet, independent of arrival order', () => {
    let state = initialMapperState()
    state = segment(state, 0, 300)
    state = segment(state, 1, 900) // speaker 1 talks more overall
    expect(mapIndexToRole(state, 1)).toBe('vet')
    expect(mapIndexToRole(state, 0)).toBe('owner')
  })

  it('falls back to word count when cumulative duration is tied', () => {
    let state = initialMapperState()
    state = segment(state, 0, 500, 3)
    state = segment(state, 1, 500, 10) // same duration, more words
    expect(mapIndexToRole(state, 1)).toBe('vet')
    expect(mapIndexToRole(state, 0)).toBe('owner')
  })

  it('exact tie (duration AND word count) resolves to first-seen == vet', () => {
    let state = initialMapperState()
    state = segment(state, 0, 400, 5) // seen first
    state = segment(state, 1, 400, 5) // identical tally, seen second
    expect(mapIndexToRole(state, 0)).toBe('vet')
    expect(mapIndexToRole(state, 1)).toBe('owner')
  })

  it('a 3rd+ speaker index folds into owner — never crashes, never a 3rd role', () => {
    let state = initialMapperState()
    state = segment(state, 0, 500)
    state = segment(state, 1, 200)
    state = segment(state, 2, 9999) // a spurious 3rd diarize index with huge duration
    expect(mapIndexToRole(state, 0)).toBe('vet')
    expect(mapIndexToRole(state, 1)).toBe('owner')
    expect(mapIndexToRole(state, 2)).toBe('owner')
  })

  it('establishment locks after the accumulated final-audio threshold, freezing the vet index (once a second candidate exists)', () => {
    let state = initialMapperState()
    // Below threshold: speaker 0 dominant so far. A second candidate is
    // observed early (minimal weight) so establishment is eligible once the
    // threshold is crossed — see F7/B5: a single candidate must never lock.
    state = segment(state, 0, 600)
    state = segment(state, 1, 50)
    expect(state.lockedVetIndex).toBeNull()
    expect(mapIndexToRole(state, 0)).toBe('vet')

    // Crosses the threshold on this segment — locks based on tallies at lock time.
    state = segment(state, 0, 500) // total 1150ms >= LOCK_MS
    expect(state.lockedVetIndex).toBe(0)
  })

  it('no auto-remap after lock: a late-arriving dominant speaker does NOT flip the resolved vet index', () => {
    let state = initialMapperState()
    state = segment(state, 0, 1200) // crosses LOCK_MS, but only one candidate — stays unlocked
    state = segment(state, 1, 10) // second candidate appears — locks now, off current tallies (vet=0)
    expect(state.lockedVetIndex).toBe(0)

    // Speaker 1 now massively out-talks speaker 0 — must NOT change the mapping.
    state = segment(state, 1, 50000)
    expect(mapIndexToRole(state, 0)).toBe('vet')
    expect(mapIndexToRole(state, 1)).toBe('owner')
    expect(state.lockedVetIndex).toBe(0)
  })

  it('does not lock with only a single candidate observed, even past the threshold (F7/B5)', () => {
    let state = initialMapperState()
    state = segment(state, 0, 5000) // way past LOCK_MS=1000, but only one speaker index ever seen
    expect(state.lockedVetIndex).toBeNull()
    // Stays provisional rather than crashing/undefined — single-speaker-so-far default.
    expect(mapIndexToRole(state, 0)).toBe('vet')
  })

  it('locks immediately once a second candidate appears, off cumulative tallies already collected', () => {
    let state = initialMapperState()
    state = segment(state, 0, 5000) // only one candidate, way past threshold — stays unlocked
    expect(state.lockedVetIndex).toBeNull()
    state = segment(state, 1, 10) // second candidate appears
    expect(state.lockedVetIndex).toBe(0) // locks now, using tallies already collected (0 dominant)
  })

  it('third+ index folds to owner unconditionally, even after invert (F6/B4)', () => {
    let state = initialMapperState()
    state = segment(state, 0, 600)
    state = segment(state, 1, 500) // total 1100ms >= LOCK_MS, two candidates -> locks vet=0
    expect(state.lockedVetIndex).toBe(0)

    state = nextMapperState(state, { type: 'invert' }, LOCK_MS)
    expect(mapIndexToRole(state, 0)).toBe('owner') // established vet, now inverted
    expect(mapIndexToRole(state, 1)).toBe('vet') // established owner, now inverted
    // A spurious 3rd diarize index was never established — must stay 'owner'
    // (Tutor), never promoted to 'vet' by the invert.
    expect(mapIndexToRole(state, 2)).toBe('owner')
  })

  it('invert swaps both roles and survives being applied before OR after lock', () => {
    let state = initialMapperState()
    state = segment(state, 0, 500)
    state = segment(state, 1, 200)
    expect(mapIndexToRole(state, 0)).toBe('vet')

    state = nextMapperState(state, { type: 'invert' }, LOCK_MS)
    expect(mapIndexToRole(state, 0)).toBe('owner')
    expect(mapIndexToRole(state, 1)).toBe('vet')

    // Inverting again flips back.
    state = nextMapperState(state, { type: 'invert' }, LOCK_MS)
    expect(mapIndexToRole(state, 0)).toBe('vet')
    expect(mapIndexToRole(state, 1)).toBe('owner')
  })

  it('reconnect clears tallies/lock but preserves the inverted flag', () => {
    let state = initialMapperState()
    state = segment(state, 0, 1200) // single candidate — provisional, not locked (F7/B5)
    state = nextMapperState(state, { type: 'invert' }, LOCK_MS)
    expect(mapIndexToRole(state, 0)).toBe('owner') // inverted

    state = nextMapperState(state, { type: 'reconnect' }, LOCK_MS)
    expect(state.lockedVetIndex).toBeNull()
    expect(state.totalDurationMs).toBe(0)
    expect(state.firstSeenOrder).toEqual([])
    expect(state.inverted).toBe(true) // preserved across reconnect

    // Re-establishment on the NEW socket's indices, with invert still applied.
    state = segment(state, 0, 1200)
    expect(mapIndexToRole(state, 0)).toBe('owner') // still inverted post re-lock
  })

  it('initialMapperState accepts an initial inverted flag (F11 — survives engine recreation)', () => {
    const state = initialMapperState(true)
    expect(state.inverted).toBe(true)
    expect(mapIndexToRole(state, 0)).toBe('owner') // vet, inverted from the start
  })
})
