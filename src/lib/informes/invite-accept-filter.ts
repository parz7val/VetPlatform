/**
 * invite-accept-filter — pure helper for the pet-ownership sync step of
 * POST /api/auth/link-invite (existing-session accept path).
 *
 * Defense-in-depth against a TOCTOU: an invitation may name a pet that was
 * ownerless (or already owned by the accepting profile) when it was
 * created, but that pet could gain a different owner before the invitation
 * is accepted. Without this filter the accept flow would blindly overwrite
 * pets.owner_id, silently completing a takeover it never authorized.
 *
 * A pet is safe to reassign to `acceptingProfileId` iff its current
 * owner_id is null (bootstrap) or already equals `acceptingProfileId`
 * (idempotent re-accept). Any other current owner means the pet must be
 * skipped, not overwritten.
 */

export interface PetOwnershipRow {
  id: string
  owner_id: string | null
}

export function filterSafePetIdsForOwnershipSync(
  pets: PetOwnershipRow[],
  acceptingProfileId: string
): string[] {
  return pets
    .filter(pet => pet.owner_id === null || pet.owner_id === acceptingProfileId)
    .map(pet => pet.id)
}
