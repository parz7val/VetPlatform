/** Computes which pet IDs need to be re-assigned vs released when the
 *  vet's draft selection differs from the persisted one.
 *
 *    - `toAssign`   — pet IDs the user added in the draft. The PATCH
 *                     for each row should set `assigned_vet_id = vetId`.
 *    - `toUnassign` — pet IDs the user removed in the draft. The PATCH
 *                     should set `assigned_vet_id = null`.
 *
 *  Pure function: takes Sets in, produces Sets out, and never mutates
 *  the inputs. Used by the AssignPanel "Aceptar" handler to fire a
 *  bounded set of API calls instead of one-per-click. */
export type AssignmentDiff = {
  toAssign:   string[]
  toUnassign: string[]
}

export function diffAssignments(
  initial: ReadonlySet<string>,
  draft:   ReadonlySet<string>,
): AssignmentDiff {
  const toAssign:   string[] = []
  const toUnassign: string[] = []

  for (const id of draft)   if (!initial.has(id)) toAssign.push(id)
  for (const id of initial) if (!draft.has(id))   toUnassign.push(id)

  return { toAssign, toUnassign }
}

/** True when the draft has any pending change vs the initial state. */
export function hasPendingChanges(diff: AssignmentDiff): boolean {
  return diff.toAssign.length > 0 || diff.toUnassign.length > 0
}
