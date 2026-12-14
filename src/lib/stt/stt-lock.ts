// Cross-tab single-recognizer election via the Web Locks API. Locks are
// per-origin and scoped by name — this works BOTH across tabs (the actual
// bug: vet opens the agenda tab + a workspace tab via window.open, or the
// owner mounts VideoRoom + FloatingVideoOverlay in the same tab) and within
// a single tab, so no separate "first mount wins" logic is needed anywhere.
//
// The lock is held for the engine's whole lifetime by never resolving the
// promise Web Locks hands to the callback until `release()` is called. If
// the tab crashes or closes, the browser force-releases the lock and the
// next queued waiter (another tab, or a re-mount) is granted it and
// transparently promotes to leader.

export interface SttLockHandle {
  release: () => void
}

export function isWebLocksSupported(): boolean {
  return typeof navigator !== 'undefined' && 'locks' in navigator
}

export function sttLockName(appointmentId: string, role: 'vet' | 'owner'): string {
  return `stt:${appointmentId}:${role}`
}

/**
 * Resolves once THIS caller becomes the lock holder (immediately if free,
 * or after waiting behind other queued tabs). Resolves to `null` only if
 * `signal` aborts before the lock is ever granted (e.g. the component
 * unmounted while queued) — in that case the caller never became leader and
 * must not start capturing.
 */
export function acquireSttLock(
  appointmentId: string,
  role: 'vet' | 'owner',
  signal?: AbortSignal
): Promise<SttLockHandle | null> {
  const name = sttLockName(appointmentId, role)
  return new Promise((resolveOuter) => {
    navigator.locks
      .request(name, { signal }, () => {
        return new Promise<void>((resolveInner) => {
          resolveOuter({ release: () => resolveInner() })
        })
      })
      .catch(() => {
        // Aborted while queued (unmount) or lock API rejected — no promotion.
        resolveOuter(null)
      })
  })
}
