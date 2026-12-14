/**
 * assign-authorization — pure decision function for
 * PATCH /api/vet/pets/[petId]/assign: may this vet set/clear this pet's
 * assigned_vet_id to this value?
 *
 * This route is a MANAGEMENT action, never relationship bootstrap — the
 * real bootstrap paths (owner-consented invite acceptance, cold pet
 * creation) never call it. Left ungated with only a role check, any vet
 * could self-assign a stranger's pet and pass the downstream
 * isAssignedVet checks in informes/appointments (the IDOR this rule
 * closes).
 *
 * Rules (superadmin bypasses all of the below — matches the pattern in
 * POST /api/vet/appointments/new and POST /api/vet/informes):
 *   - Assigning to a vet other than the caller is never allowed for a
 *     plain vet — reassigning a patient to a DIFFERENT vet is a
 *     superadmin-only capability.
 *   - Self-assigning (targetVetId === callerId) requires the caller to
 *     already be linked to the pet's owner (see vet-owner-link.ts).
 *   - Clearing (targetVetId === null) is only allowed when the pet is
 *     currently assigned to the caller (self-unassign); a vet may not
 *     clear another vet's assignment.
 */

export interface DecideAssignInput {
  isSuperadmin: boolean
  /** `assigned_vet_id` from the request body — null clears the assignment. */
  targetVetId: string | null
  /** `profile.id` of the vet making the request. */
  callerId: string
  /** The pet's `assigned_vet_id` before this request. */
  currentAssignedVetId: string | null
  /** Result of isVetLinkedToOwner(caller, pet.owner_id). */
  isLinkedToOwner: boolean
}

export type DecideAssignReason = 'cross-vet' | 'unlinked-owner' | 'foreign-clear'

export type DecideAssignResult =
  | { allowed: true }
  | { allowed: false; reason: DecideAssignReason }

export function decideAssign(input: DecideAssignInput): DecideAssignResult {
  if (input.isSuperadmin) return { allowed: true }

  if (input.targetVetId !== null) {
    if (input.targetVetId !== input.callerId) {
      return { allowed: false, reason: 'cross-vet' }
    }
    return input.isLinkedToOwner
      ? { allowed: true }
      : { allowed: false, reason: 'unlinked-owner' }
  }

  return input.currentAssignedVetId === input.callerId
    ? { allowed: true }
    : { allowed: false, reason: 'foreign-clear' }
}
