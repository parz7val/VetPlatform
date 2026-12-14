// Pure batching for the durable transcript flush. Interims are never
// persisted — the caller must only feed final entries in. Batches flush at
// >=10 entries OR 5s, whichever comes first. The upsert payload is keyed by
// the client-generated entry id, so re-flushing the same batch (retry, or
// both vet+owner tabs flushing overlapping entries) is idempotent by
// construction — the DB arbitrates via `on conflict (id) do nothing`.

// ── Completed-appointment flush grace window ────────────────────────────────
// POST /api/consultations/[id]/transcript/route.ts hard-rejects cancelled/
// expired appointments, but 'completed' gets a grace period instead: the tail
// beacon flush fired by useSpeechRecognition's cleanup (flushBufferBeacon,
// pagehide/unmount above) can legitimately land AFTER the vet's action that
// marks the appointment completed elsewhere in the app — a hard gate there
// would silently lose the last utterances. Every status transition in this
// codebase writes `updated_at` (see src/app/api/appointments/[id]/route.ts
// PATCH), so it doubles as "time since this appointment became terminal".
export const TRANSCRIPT_FLUSH_COMPLETED_GRACE_MS = 10 * 60_000

/**
 * Pure boundary check for the grace window above. `updatedAtIso` is the
 * appointment's `updated_at` column (ISO timestamp); an unparsable value
 * fails closed (returns false) rather than risking division-by-NaN letting
 * every completed appointment through forever.
 */
export function isWithinCompletedGrace(
  updatedAtIso: string | null | undefined,
  now: number,
  graceMs: number = TRANSCRIPT_FLUSH_COMPLETED_GRACE_MS,
): boolean {
  if (!updatedAtIso) return false
  const updatedAtMs = Date.parse(updatedAtIso)
  if (!Number.isFinite(updatedAtMs)) return false
  return now - updatedAtMs <= graceMs
}

export interface TranscriptEntryLike {
  id: string
  timestamp: string
  speaker: 'vet' | 'owner'
  text: string
  interim?: boolean
}

export interface BatcherState {
  pending: TranscriptEntryLike[]
  firstAddedAt: number | null
}

export const MAX_BATCH_SIZE = 10
export const MAX_BATCH_WAIT_MS = 5000

export function initialBatcherState(): BatcherState {
  return { pending: [], firstAddedAt: null }
}

/**
 * Interims are dropped silently. Duplicate ids within the pending batch are
 * deduped. Also enforces MAX_BUFFERED_ENTRIES here, not only in
 * requeueFailed: with backoff windows up to MAX_RETRY_BACKOFF_MS (60s), a
 * flaky flush endpoint means addEntry alone can keep growing the pending
 * buffer for up to a minute between flush attempts, so the write path needs
 * its own cap rather than relying solely on the post-failure requeue path.
 */
export function addEntry(state: BatcherState, entry: TranscriptEntryLike, now: number): BatcherState {
  if (entry.interim) return state
  if (state.pending.some((e) => e.id === entry.id)) return state
  let pending = [...state.pending, entry]
  if (pending.length > MAX_BUFFERED_ENTRIES) {
    pending = pending.slice(pending.length - MAX_BUFFERED_ENTRIES)
  }
  return {
    pending,
    firstAddedAt: state.firstAddedAt ?? now,
  }
}

export function shouldFlush(state: BatcherState, now: number): boolean {
  if (state.pending.length === 0) return false
  if (state.pending.length >= MAX_BATCH_SIZE) return true
  return state.firstAddedAt !== null && now - state.firstAddedAt >= MAX_BATCH_WAIT_MS
}

export function flush(state: BatcherState): { toFlush: TranscriptEntryLike[]; next: BatcherState } {
  return { toFlush: state.pending, next: initialBatcherState() }
}

// Hard cap on the client-side retry buffer — unbounded growth would leak
// memory on a long consult with a flaky network.
export const MAX_BUFFERED_ENTRIES = 500

/**
 * Re-queues a failed flush batch back onto the pending buffer (prepended —
 * the failed batch is strictly older than anything added to `state` while
 * the failed request was in flight). Idempotent by construction: entry ids
 * are client-generated once per utterance and the DB upserts on
 * conflict(id) do nothing, so re-flushing the same batch is always safe.
 * Bounded: drops the oldest entries beyond `maxSize` instead of growing
 * unbounded, and reports how many were dropped so the caller can warn.
 */
export function requeueFailed(
  state: BatcherState,
  failedBatch: TranscriptEntryLike[],
  now: number,
  maxSize: number = MAX_BUFFERED_ENTRIES
): { state: BatcherState; droppedCount: number } {
  let merged = [...failedBatch, ...state.pending]
  let droppedCount = 0
  if (merged.length > maxSize) {
    droppedCount = merged.length - maxSize
    merged = merged.slice(droppedCount)
  }
  return {
    state: { pending: merged, firstAddedAt: state.firstAddedAt ?? now },
    droppedCount,
  }
}

// ── Flush retry backoff ────────────────────────────────────────────────────
// A permanently-failing flush endpoint would otherwise be retried every tick
// (FLUSH_TICK_MS in useSpeechRecognition.ts) forever — pointless load on a
// dead endpoint. Exponential backoff, doubling per consecutive failure and
// capped at 60s, spaces retries out while staying deterministic (the caller
// always supplies `now`, never `Date.now()` internally) so this stays pure
// and unit-testable like the rest of this module.

export interface RetryState {
  /** Consecutive flush failures since the last success. 0 == healthy. */
  failures: number
  /** Epoch ms before which an automatic flush attempt must not be made, or
   *  `null` when there's no pending backoff (healthy, or never failed). */
  nextRetryAt: number | null
}

export function initialRetryState(): RetryState {
  return { failures: 0, nextRetryAt: null }
}

/**
 * Backoff schedule: 5s, 10s, 20s, 40s, capped at 60s from the 5th failure
 * onward — `5000 * 2^(failures-1)`, min'd against `MAX_RETRY_BACKOFF_MS`.
 * `failures` is expected to be >=1 (call sites only reach this via
 * recordFlushFailure, which always increments first).
 */
export const BASE_RETRY_BACKOFF_MS = 5000
export const MAX_RETRY_BACKOFF_MS = 60000

export function backoffDelayMs(failures: number): number {
  return Math.min(BASE_RETRY_BACKOFF_MS * 2 ** (failures - 1), MAX_RETRY_BACKOFF_MS)
}

/** Records a failed flush attempt — bumps the failure count and schedules
 *  the next allowed automatic attempt using the exponential backoff above. */
export function recordFlushFailure(state: RetryState, now: number): RetryState {
  const failures = state.failures + 1
  return { failures, nextRetryAt: now + backoffDelayMs(failures) }
}

/** A successful flush clears the backoff entirely — the next failure (if
 *  any) starts the schedule over from the base delay. */
export function recordFlushSuccess(): RetryState {
  return initialRetryState()
}

/** Gate for the AUTOMATIC flush paths (tick + handleEntry's threshold
 *  check) — NOT for user-initiated or last-gasp flushes, which must bypass
 *  backoff entirely (see flushBufferBeacon and invertSpeakers in
 *  useSpeechRecognition.ts). */
export function canAttemptFlush(retry: RetryState, now: number): boolean {
  return retry.nextRetryAt === null || now >= retry.nextRetryAt
}

/**
 * Distinguishes a TERMINAL flush rejection from a transient one. The flush
 * route (POST /api/consultations/[id]/transcript) only ever answers 403 for
 * its terminal-status gate — cancelled/expired appointments (hard reject),
 * or a completed appointment past isWithinCompletedGrace() above — none of
 * which can become flushable again within the appointment's lifetime. The
 * caller (useSpeechRecognition.ts) must not requeue-and-backoff a batch
 * rejected this way: a permanent 403 would otherwise retry forever. Every
 * other non-ok status (5xx, 429, network errors surfacing as a thrown
 * error) is transient and keeps the normal requeue+backoff behavior.
 */
export function isTerminalFlushStatus(status: number): boolean {
  return status === 403
}

export interface TranscriptUpsertRow {
  id: string
  appointment_id: string
  speaker: 'vet' | 'owner'
  text: string
  spoken_at: string
}

/** Deterministic per-entry payload — flushing the same ids twice produces the same rows. */
export function toUpsertPayload(entries: TranscriptEntryLike[], appointmentId: string): TranscriptUpsertRow[] {
  return entries.map((e) => ({
    id: e.id,
    appointment_id: appointmentId,
    speaker: e.speaker,
    text: e.text,
    spoken_at: e.timestamp,
  }))
}

/**
 * Seed-on-reopen merge: combines persisted transcript history (fetched once
 * via GET /api/consultations/[id]/transcript) with whatever is already in
 * the hook's live `entries` state, deduping by id (client-generated ids are
 * the PK, so this is dedupe-for-free) and preserving chronological order —
 * persisted history first (sorted by timestamp), then any live entries not
 * already covered by the seed.
 *
 * The caller MUST seed by setting state directly (not via the normal
 * handleEntry path) so seeded entries are never re-broadcast over Realtime
 * and never re-enter the flush buffer — they already came from the DB.
 */
export function mergeSeededEntries<T extends TranscriptEntryLike>(seeded: T[], current: T[]): T[] {
  const sortedSeeded = [...seeded].sort((a, b) => a.timestamp.localeCompare(b.timestamp))
  const seededIds = new Set(sortedSeeded.map((e) => e.id))
  const rest = current.filter((e) => !seededIds.has(e.id))
  return [...sortedSeeded, ...rest]
}

// ── Presencial ⇄ invert helpers (F1/F2/F6/F8/F12/F13) ──────────────────────

/** Pure swap — the presencial ⇄ correction only ever has two roles to flip between. */
export function invertSpeaker(speaker: 'vet' | 'owner'): 'vet' | 'owner' {
  return speaker === 'vet' ? 'owner' : 'vet'
}

/**
 * Swaps every entry's speaker (interim + final alike) — used for the local
 * optimistic swap on the tab that clicked ⇄, and identically for follower
 * tabs applying the `relabel` broadcast event (F12) so every open tab for
 * the appointment stays consistent without a reload.
 */
export function invertEntries<T extends { speaker: 'vet' | 'owner' }>(entries: T[]): T[] {
  return entries.map((e) => ({ ...e, speaker: invertSpeaker(e.speaker) }))
}

/**
 * Flips the speaker of every PENDING (not-yet-flushed) entry. Required by the
 * sequenced invert: finals that arrive between the final pre-invert flush and
 * the engine flip are buffered with pre-invert labels — the relabel RPC ran
 * before they existed in the DB, so without this flip they would be persisted
 * with the wrong (old) label after auto-flush resumes.
 */
export function invertPendingSpeakers(state: BatcherState): BatcherState {
  if (state.pending.length === 0) return state
  return {
    ...state,
    pending: state.pending.map((e) => ({
      ...e,
      speaker: e.speaker === 'vet' || e.speaker === 'owner' ? invertSpeaker(e.speaker) : e.speaker,
    })),
  }
}

/**
 * Live (in-memory) entries-array replace semantics for an incoming entry
 * (interim or final), shared by the local handleEntry path and the
 * Realtime broadcast subscription (F8). Dedup is by id, NEVER by speaker:
 * a Deepgram engine only ever has ONE outstanding interim at a time, whose
 * id is stable across successive interim updates of the same utterance
 * (see deepgram-engine.ts's `currentInterimId`) even though its
 * provisional `speaker` label can change between updates while the mapper
 * is still unlocked. Filtering by "interim && same speaker" (the old rule)
 * left a ghost duplicate under the stale label whenever the provisional
 * speaker flipped mid-utterance, and failed to clean up the outstanding
 * interim on final arrival if the final's resolved speaker differed from
 * the interim's last provisional one.
 */
export function applyLiveEntry<T extends { id: string; interim?: boolean }>(prev: T[], entry: T): T[] {
  const existingIdx = prev.findIndex((e) => e.id === entry.id)
  if (existingIdx !== -1) {
    const existing = prev[existingIdx]
    if (!existing.interim && !entry.interim) {
      // Both are finals for the same id — an idempotent duplicate (e.g. a
      // broadcast echo of our own already-applied final). Keep the
      // original position; never reorder an already-settled entry.
      return prev
    }
    // Same-id progression (interim -> updated interim). Replace in place,
    // never keyed on speaker (F8) — this is what makes a provisional
    // speaker label changing mid-utterance never leave a ghost duplicate.
    const next = [...prev]
    next[existingIdx] = entry
    return next
  }
  if (entry.interim) return [...prev, entry]
  // A FINAL always concludes whatever interim was outstanding — dropped
  // unconditionally, never scoped by speaker or id: Deepgram assigns each
  // final a FRESH id that never matches the interim's stable id (see
  // deepgram-engine.ts's emitDiarizedEntries), so id alone cannot
  // correlate them, and there is only ever one outstanding interim per
  // engine/mic at a time.
  const withoutInterims = prev.filter((e) => !e.interim)
  return [...withoutInterims, entry]
}
