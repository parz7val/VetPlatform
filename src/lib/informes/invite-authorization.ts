/**
 * invite-authorization — pure decision function for
 * POST /api/invitations/create: may this inviter mint an invitation that
 * carries a `pet_id`?
 *
 * This is the primary fix for the pet-ownership-takeover IDOR: the accept
 * flow (auth/link-invite and auth/accept-invite → accept_invite_tx) writes
 * pets.owner_id + assigned_vet_id straight from the invitation row with no
 * further check. Gating CREATE means a malicious invitation naming a
 * victim's pet can never exist in the first place, so the accept side never
 * receives bad input.
 *
 * Legit cases a pet_id invitation must still support:
 *   - BOOTSTRAP: the pet has no owner yet (cold-created walk-in) — only the
 *     vet the pet is currently assigned to may invite the real human owner
 *     to claim it. superadmin bypasses.
 *   - RE-LINK: the pet already has an owner and the invited email IS that
 *     owner's current email (resend / co-owner invite to the same person).
 *   - TAKEOVER (blocked): the pet already has an owner and the invited
 *     email is someone else.
 */

export interface DecideInvitePetInput {
  isSuperadmin: boolean
  /** Whether a pet row was found for the given pet_id. */
  petExists: boolean
  /** The pet's current owner_id, or null if ownerless. */
  petOwnerId: string | null
  /** The pet's current assigned_vet_id, or null. */
  petAssignedVetId: string | null
  /** profile.id of the inviter. */
  inviterProfileId: string
  /** Whether the inviter's role is 'veterinarian'. */
  inviterIsVet: boolean
  /** The email the invitation is being sent to. */
  invitedEmail: string
  /** The current owner's email (profiles.email for petOwnerId), or null when the pet is ownerless. */
  currentOwnerEmail: string | null
}

export type DecideInvitePetCode = 'not-found' | 'not-assigned-vet' | 'takeover'

export type DecideInvitePetResult =
  | { allow: true }
  | { deny: true; status: number; code: DecideInvitePetCode }

export function decideInvitePet(input: DecideInvitePetInput): DecideInvitePetResult {
  if (!input.petExists) {
    return { deny: true, status: 404, code: 'not-found' }
  }

  if (input.isSuperadmin) return { allow: true }

  if (input.petOwnerId === null) {
    const isAssignedVet = input.inviterIsVet && input.petAssignedVetId === input.inviterProfileId
    return isAssignedVet
      ? { allow: true }
      : { deny: true, status: 403, code: 'not-assigned-vet' }
  }

  const normalizedInvited = input.invitedEmail.trim().toLowerCase()
  const normalizedCurrent = (input.currentOwnerEmail ?? '').trim().toLowerCase()

  return normalizedCurrent !== '' && normalizedInvited === normalizedCurrent
    ? { allow: true }
    : { deny: true, status: 403, code: 'takeover' }
}
