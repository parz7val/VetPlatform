/**
 * record-authorization — pure decision function for
 * POST /api/vet/informes: can this vet create a medical record for this pet?
 *
 * Extracted so the rule is unit-testable without touching Supabase and so
 * the route handler never has to freehand it. OWNER-SCOPED, matching the
 * platform's actual patient-visibility rule (src/app/api/vet/pets/route.ts:
 * 18-46 — the query that backs the /vet/informes/new picker and
 * NewAppointmentModal): a vet may create a record for a pet iff the vet is
 * directly assigned to that pet, OR the vet is linked to that pet's owner
 * (see src/lib/informes/vet-owner-link.ts — assigned to any of the owner's
 * pets, or has any appointment with the owner). superadmin bypasses,
 * matching the existing pattern used in PATCH /api/vet/informes/[id] and
 * POST .../addenda (`profile.role !== 'superadmin'`).
 *
 * Previously this was pet-scoped (required an appointment tied to this
 * specific pet_id), which was stricter than what the UI already presents:
 * a vet could see a pet in their patient picker (owner-scoped) and then get
 * a false 403 trying to create a record for it. This aligns the two.
 */

export interface CanCreateRecordForPetInput {
  isSuperadmin: boolean
  isAssignedVet: boolean
  isVetLinkedToOwner: boolean
}

export function canCreateRecordForPet(input: CanCreateRecordForPetInput): boolean {
  return input.isSuperadmin || input.isAssignedVet || input.isVetLinkedToOwner
}

/**
 * canAffiliateOwner — pure decision for
 * POST /api/vet/patients/[ownerId]/affiliate: may this vet bulk-(un)affiliate
 * an owner's active pets? A pure management action (never relationship
 * bootstrap — that always goes through owner-consented invite acceptance or
 * cold pet creation), gated on the same owner-scoped link used everywhere
 * else in this file. superadmin bypasses.
 */
export interface CanAffiliateOwnerInput {
  isSuperadmin: boolean
  isVetLinkedToOwner: boolean
}

export function canAffiliateOwner(input: CanAffiliateOwnerInput): boolean {
  return input.isSuperadmin || input.isVetLinkedToOwner
}
