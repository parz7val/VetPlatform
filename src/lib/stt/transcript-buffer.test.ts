import { describe, it, expect } from 'vitest'
import {
  initialBatcherState, addEntry, shouldFlush, flush, toUpsertPayload, requeueFailed, invertPendingSpeakers,
  mergeSeededEntries, MAX_BATCH_SIZE, MAX_BATCH_WAIT_MS, MAX_BUFFERED_ENTRIES,
  invertSpeaker, invertEntries, applyLiveEntry,
  initialRetryState, recordFlushFailure, recordFlushSuccess, backoffDelayMs, canAttemptFlush,
  BASE_RETRY_BACKOFF_MS, MAX_RETRY_BACKOFF_MS,
  isWithinCompletedGrace, TRANSCRIPT_FLUSH_COMPLETED_GRACE_MS,
  isTerminalFlushStatus,
} from './transcript-buffer'

function mkEntry(id: string, interim = false) {
  return { id, timestamp: '10:00:00', speaker: 'vet' as const, text: `text-${id}`, interim }
}

describe('transcript batcher', () => {
  it('excludes interim entries entirely', () => {
    let state = initialBatcherState()
    state = addEntry(state, mkEntry('a', true), 0)
    expect(state.pending).toHaveLength(0)
    expect(shouldFlush(state, 0)).toBe(false)
  })

  it('flushes once >=10 final entries are pending', () => {
    let state = initialBatcherState()
    for (let i = 0; i < MAX_BATCH_SIZE - 1; i++) {
      state = addEntry(state, mkEntry(`e${i}`), 0)
    }
    expect(shouldFlush(state, 0)).toBe(false)
    state = addEntry(state, mkEntry(`e${MAX_BATCH_SIZE - 1}`), 0)
    expect(shouldFlush(state, 0)).toBe(true)
  })

  it('flushes after 5s even with fewer than 10 entries', () => {
    let state = initialBatcherState()
    state = addEntry(state, mkEntry('a'), 1000)
    expect(shouldFlush(state, 1000 + MAX_BATCH_WAIT_MS - 1)).toBe(false)
    expect(shouldFlush(state, 1000 + MAX_BATCH_WAIT_MS)).toBe(true)
  })

  it('does not flush an empty batch', () => {
    expect(shouldFlush(initialBatcherState(), 999999)).toBe(false)
  })

  it('flush() resets state and returns exactly the pending entries', () => {
    let state = initialBatcherState()
    state = addEntry(state, mkEntry('a'), 0)
    state = addEntry(state, mkEntry('b'), 0)
    const { toFlush, next } = flush(state)
    expect(toFlush.map((e) => e.id)).toEqual(['a', 'b'])
    expect(next.pending).toHaveLength(0)
    expect(next.firstAddedAt).toBeNull()
  })

  it('toUpsertPayload is deterministic for the same ids — re-flushing is idempotent', () => {
    const entries = [mkEntry('a'), mkEntry('b')]
    const p1 = toUpsertPayload(entries, 'appt-1')
    const p2 = toUpsertPayload(entries, 'appt-1')
    expect(p1).toEqual(p2)
    expect(p1[0]).toEqual({ id: 'a', appointment_id: 'appt-1', speaker: 'vet', text: 'text-a', spoken_at: '10:00:00' })
  })

  it('dedupes duplicate ids added to the same pending batch', () => {
    let state = initialBatcherState()
    state = addEntry(state, mkEntry('a'), 0)
    state = addEntry(state, mkEntry('a'), 100)
    expect(state.pending).toHaveLength(1)
  })

  it('enforces MAX_BUFFERED_ENTRIES on the write path, not just on requeueFailed — dropping the oldest entries once the cap is exceeded', () => {
    let state = initialBatcherState()
    for (let i = 0; i < MAX_BUFFERED_ENTRIES; i++) {
      state = addEntry(state, mkEntry(`e${i}`), 0)
    }
    expect(state.pending).toHaveLength(MAX_BUFFERED_ENTRIES)

    state = addEntry(state, mkEntry('overflow'), 0)

    expect(state.pending).toHaveLength(MAX_BUFFERED_ENTRIES)
    // The oldest entry (e0) is dropped; the newest (overflow) is kept.
    expect(state.pending[0].id).toBe('e1')
    expect(state.pending[state.pending.length - 1].id).toBe('overflow')
  })
})

describe('requeueFailed (client-side retry on flush failure)', () => {
  it('prepends the failed batch back onto the pending buffer', () => {
    let state = initialBatcherState()
    state = addEntry(state, mkEntry('new-1'), 1000)

    const failedBatch = [mkEntry('old-1'), mkEntry('old-2')]
    const { state: next, droppedCount } = requeueFailed(state, failedBatch, 2000)

    expect(next.pending.map((e) => e.id)).toEqual(['old-1', 'old-2', 'new-1'])
    expect(droppedCount).toBe(0)
  })

  it('is idempotent to re-flush: re-queued entries carry the same client-generated ids', () => {
    const failedBatch = [mkEntry('a'), mkEntry('b')]
    const { state: next } = requeueFailed(initialBatcherState(), failedBatch, 1000)
    const { toFlush } = flush(next)
    expect(toUpsertPayload(toFlush, 'appt-1')).toEqual(toUpsertPayload(failedBatch, 'appt-1'))
  })

  it('drops the oldest entries beyond the cap instead of growing unbounded', () => {
    const state = initialBatcherState()
    const failedBatch = Array.from({ length: 5 }, (_, i) => mkEntry(`failed-${i}`))
    const { state: next, droppedCount } = requeueFailed(state, failedBatch, 1000, 3)

    expect(droppedCount).toBe(2)
    expect(next.pending).toHaveLength(3)
    // Oldest (front of the merged list) are dropped first.
    expect(next.pending.map((e) => e.id)).toEqual(['failed-2', 'failed-3', 'failed-4'])
  })

  it('preserves the original firstAddedAt when the buffer already had a pending batch', () => {
    let state = initialBatcherState()
    state = addEntry(state, mkEntry('new-1'), 500)
    const { state: next } = requeueFailed(state, [mkEntry('old-1')], 9999)
    expect(next.firstAddedAt).toBe(500)
  })

  it('sets firstAddedAt to now when the buffer was empty', () => {
    const { state: next } = requeueFailed(initialBatcherState(), [mkEntry('old-1')], 4242)
    expect(next.firstAddedAt).toBe(4242)
  })

  it('reports zero dropped entries when under the cap', () => {
    const { droppedCount } = requeueFailed(initialBatcherState(), [mkEntry('a')], 0, 500)
    expect(droppedCount).toBe(0)
  })
})

describe('mergeSeededEntries (seed-on-reopen)', () => {
  function mkTimed(id: string, timestamp: string) {
    return { id, timestamp, speaker: 'vet' as const, text: `text-${id}` }
  }

  it('dedupes by id — a live entry already covered by the seed is not duplicated', () => {
    const seeded = [mkTimed('a', '10:00:00')]
    const current = [mkTimed('a', '10:00:00'), mkTimed('b', '10:00:05')]
    const merged = mergeSeededEntries(seeded, current)
    expect(merged.map((e) => e.id)).toEqual(['a', 'b'])
  })

  it('orders persisted history first, sorted by timestamp, ahead of live entries', () => {
    const seeded = [mkTimed('c', '10:00:10'), mkTimed('a', '10:00:00')]
    const current = [mkTimed('live-1', '10:00:20')]
    const merged = mergeSeededEntries(seeded, current)
    expect(merged.map((e) => e.id)).toEqual(['a', 'c', 'live-1'])
  })

  it('seeded entries are pure data — merging does not mutate the inputs', () => {
    const seeded = [mkTimed('a', '10:00:00')]
    const current: ReturnType<typeof mkTimed>[] = []
    mergeSeededEntries(seeded, current)
    expect(seeded).toHaveLength(1)
    expect(current).toHaveLength(0)
  })

  it('returns just the live entries when there is nothing to seed', () => {
    const current = [mkTimed('live-1', '10:00:20')]
    expect(mergeSeededEntries([], current)).toEqual(current)
  })
})

describe('invertSpeaker / invertEntries (⇄ correction)', () => {
  it('swaps vet <-> owner', () => {
    expect(invertSpeaker('vet')).toBe('owner')
    expect(invertSpeaker('owner')).toBe('vet')
  })

  it('inverting twice returns the original speaker', () => {
    expect(invertSpeaker(invertSpeaker('vet'))).toBe('vet')
  })

  it('invertEntries swaps every entry, interim and final alike, without mutating the input', () => {
    const entries = [
      { id: 'a', speaker: 'vet' as const, interim: false },
      { id: 'b', speaker: 'owner' as const, interim: true },
    ]
    const inverted = invertEntries(entries)
    expect(inverted.map((e) => e.speaker)).toEqual(['owner', 'vet'])
    expect(entries.map((e) => e.speaker)).toEqual(['vet', 'owner']) // original untouched
  })
})

interface LiveEntry {
  id: string
  speaker: 'vet' | 'owner'
  text: string
  interim: boolean
}

describe('applyLiveEntry (F8 — interim replace-in-place, dedup by id not speaker)', () => {
  it('a new interim replaces the previous interim from the same utterance (same id) even if its provisional speaker changed', () => {
    const prev: LiveEntry[] = [{ id: 'u1', speaker: 'vet', text: 'hola...', interim: true }]
    const next = applyLiveEntry(prev, { id: 'u1', speaker: 'owner', text: 'hola mundo...', interim: true } satisfies LiveEntry)
    expect(next).toEqual([{ id: 'u1', speaker: 'owner', text: 'hola mundo...', interim: true }])
  })

  it('final arrival removes the outstanding interim regardless of which provisional speaker it carried', () => {
    const prev: LiveEntry[] = [{ id: 'u1', speaker: 'vet', text: 'hola...', interim: true }]
    const next = applyLiveEntry(prev, { id: 'final-1', speaker: 'owner', text: 'hola mundo', interim: false } satisfies LiveEntry)
    expect(next).toEqual([{ id: 'final-1', speaker: 'owner', text: 'hola mundo', interim: false }])
  })

  it('does not duplicate a final whose id is already present (idempotent)', () => {
    const prev: LiveEntry[] = [{ id: 'final-1', speaker: 'vet', text: 'hola', interim: false }]
    const next = applyLiveEntry(prev, { id: 'final-1', speaker: 'vet', text: 'hola', interim: false } satisfies LiveEntry)
    expect(next).toHaveLength(1)
  })

  it('a stale interim under a DIFFERENT speaker than the final that concludes it is still removed (never keyed on speaker) — realistic: a final always gets a FRESH id, never the interim\'s', () => {
    // Old buggy rule only removed interims with the SAME speaker as the
    // incoming entry, leaving a ghost duplicate under the old label.
    const prev: LiveEntry[] = [
      { id: 'final-0', speaker: 'vet', text: 'done', interim: false },
      { id: 'u1', speaker: 'vet', text: 'partial...', interim: true },
    ]
    const next = applyLiveEntry(prev, { id: 'final-1', speaker: 'owner', text: 'partial complete', interim: false } satisfies LiveEntry)
    expect(next).toEqual([
      { id: 'final-0', speaker: 'vet', text: 'done', interim: false },
      { id: 'final-1', speaker: 'owner', text: 'partial complete', interim: false },
    ])
  })

  it('an interim update replaces in place, at its original array position (never reordered to the end)', () => {
    const prev: LiveEntry[] = [
      { id: 'final-0', speaker: 'vet', text: 'done', interim: false },
      { id: 'u1', speaker: 'vet', text: 'partial...', interim: true },
    ]
    const next = applyLiveEntry(prev, { id: 'u1', speaker: 'vet', text: 'partial complete...', interim: true } satisfies LiveEntry)
    expect(next).toEqual([
      { id: 'final-0', speaker: 'vet', text: 'done', interim: false },
      { id: 'u1', speaker: 'vet', text: 'partial complete...', interim: true },
    ])
  })

  it('a duplicate final (idempotent broadcast echo) keeps its original position, never reordered to the end', () => {
    const prev: LiveEntry[] = [
      { id: 'final-0', speaker: 'vet', text: 'primero', interim: false },
      { id: 'final-1', speaker: 'owner', text: 'segundo', interim: false },
    ]
    const next = applyLiveEntry(prev, { id: 'final-0', speaker: 'vet', text: 'primero', interim: false } satisfies LiveEntry)
    expect(next).toEqual(prev)
  })
})

describe('flush retry backoff (permanently-failing endpoint must not retry every tick forever)', () => {
  it('starts healthy: zero failures, no scheduled retry', () => {
    const state = initialRetryState()
    expect(state).toEqual({ failures: 0, nextRetryAt: null })
    expect(canAttemptFlush(state, 0)).toBe(true)
  })

  it('backoffDelayMs doubles per consecutive failure, capped at 60s: 5s/10s/20s/40s/60s', () => {
    expect(backoffDelayMs(1)).toBe(5000)
    expect(backoffDelayMs(2)).toBe(10000)
    expect(backoffDelayMs(3)).toBe(20000)
    expect(backoffDelayMs(4)).toBe(40000)
    expect(backoffDelayMs(5)).toBe(60000) // 5000*2^4=80000, capped at MAX_RETRY_BACKOFF_MS
    expect(backoffDelayMs(6)).toBe(60000) // stays capped beyond the 5th failure
  })

  it('backoffDelayMs matches BASE/MAX_RETRY_BACKOFF_MS constants', () => {
    expect(backoffDelayMs(1)).toBe(BASE_RETRY_BACKOFF_MS)
    expect(backoffDelayMs(20)).toBe(MAX_RETRY_BACKOFF_MS)
  })

  it('recordFlushFailure increments failures and schedules nextRetryAt using the backoff delay', () => {
    let state = initialRetryState()
    state = recordFlushFailure(state, 1000)
    expect(state).toEqual({ failures: 1, nextRetryAt: 1000 + 5000 })
    state = recordFlushFailure(state, 6000)
    expect(state).toEqual({ failures: 2, nextRetryAt: 6000 + 10000 })
  })

  it('recordFlushSuccess resets to the initial healthy state', () => {
    const failed = recordFlushFailure(recordFlushFailure(initialRetryState(), 0), 5000)
    expect(recordFlushSuccess()).toEqual(initialRetryState())
    // A subsequent failure after a reset starts the schedule over from the base delay.
    const next = recordFlushFailure(recordFlushSuccess(), 9000)
    expect(next).toEqual({ failures: 1, nextRetryAt: 9000 + 5000 })
    expect(failed.failures).toBe(2) // sanity: the pre-reset state is unaffected
  })

  it('canAttemptFlush gates on nextRetryAt: false before it, true at/after it', () => {
    const state = recordFlushFailure(initialRetryState(), 1000) // nextRetryAt = 6000
    expect(canAttemptFlush(state, 5999)).toBe(false)
    expect(canAttemptFlush(state, 6000)).toBe(true)
    expect(canAttemptFlush(state, 7000)).toBe(true)
  })
})

describe('invertPendingSpeakers', () => {
  it('flips the speaker of every pending entry (invert during the RPC window)', () => {
    let state = initialBatcherState()
    state = addEntry(state, { id: 'p1', speaker: 'vet', text: 'hola', timestamp: '10:00:01', interim: false }, 0)
    state = addEntry(state, { id: 'p2', speaker: 'owner', text: 'buenas', timestamp: '10:00:02', interim: false }, 0)
    const next = invertPendingSpeakers(state)
    expect(next.pending.map((e) => e.speaker)).toEqual(['owner', 'vet'])
    expect(next.pending.map((e) => e.id)).toEqual(['p1', 'p2'])
  })

  it('is a no-op on an empty buffer (returns the same state object)', () => {
    const state = initialBatcherState()
    expect(invertPendingSpeakers(state)).toBe(state)
  })

  it('preserves firstAddedAt so flush timing is unaffected', () => {
    let state = initialBatcherState()
    state = addEntry(state, { id: 'p1', speaker: 'vet', text: 'hola', timestamp: '10:00:01', interim: false }, 1234)
    const next = invertPendingSpeakers(state)
    expect(next.firstAddedAt).toBe(state.firstAddedAt)
  })
})

describe('isWithinCompletedGrace (completed-appointment transcript flush grace window)', () => {
  const now = Date.parse('2026-07-16T12:10:00.000Z')

  it('allows a flush at exactly the grace boundary (inclusive)', () => {
    const updatedAt = new Date(now - TRANSCRIPT_FLUSH_COMPLETED_GRACE_MS).toISOString()
    expect(isWithinCompletedGrace(updatedAt, now)).toBe(true)
  })

  it('rejects a flush one millisecond past the grace boundary', () => {
    const updatedAt = new Date(now - TRANSCRIPT_FLUSH_COMPLETED_GRACE_MS - 1).toISOString()
    expect(isWithinCompletedGrace(updatedAt, now)).toBe(false)
  })

  it('allows a flush immediately after the completed transition (zero elapsed)', () => {
    expect(isWithinCompletedGrace(new Date(now).toISOString(), now)).toBe(true)
  })

  it('allows a flush whose updated_at is in the future (clock skew) — elapsed goes negative, which trivially satisfies <= graceMs', () => {
    const updatedAt = new Date(now + 5000).toISOString()
    expect(isWithinCompletedGrace(updatedAt, now)).toBe(true)
  })

  it('fails closed on a null/undefined updated_at', () => {
    expect(isWithinCompletedGrace(null, now)).toBe(false)
    expect(isWithinCompletedGrace(undefined, now)).toBe(false)
  })

  it('fails closed on an unparsable updated_at', () => {
    expect(isWithinCompletedGrace('not-a-date', now)).toBe(false)
  })

  it('respects a custom grace window override', () => {
    const oneMinute = 60_000
    const updatedAt = new Date(now - 30_000).toISOString()
    expect(isWithinCompletedGrace(updatedAt, now, oneMinute)).toBe(true)
    expect(isWithinCompletedGrace(updatedAt, now, 10_000)).toBe(false)
  })
})

describe('isTerminalFlushStatus', () => {
  it('treats 403 as terminal — the flush route\'s only status for its terminal-status gate', () => {
    expect(isTerminalFlushStatus(403)).toBe(true)
  })

  it('treats every other status as transient (retryable)', () => {
    expect(isTerminalFlushStatus(429)).toBe(false)
    expect(isTerminalFlushStatus(500)).toBe(false)
    expect(isTerminalFlushStatus(502)).toBe(false)
    expect(isTerminalFlushStatus(401)).toBe(false)
    expect(isTerminalFlushStatus(404)).toBe(false)
    expect(isTerminalFlushStatus(200)).toBe(false)
  })
})
