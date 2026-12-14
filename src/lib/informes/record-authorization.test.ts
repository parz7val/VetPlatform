import { describe, it, expect } from 'vitest'
import { canCreateRecordForPet, canAffiliateOwner } from './record-authorization'

describe('canCreateRecordForPet', () => {
  it('allows a vet directly assigned to the pet', () => {
    expect(
      canCreateRecordForPet({ isSuperadmin: false, isAssignedVet: true, isVetLinkedToOwner: false })
    ).toBe(true)
  })

  it('allows a vet linked to the pet\'s owner (owner-scoped, even if not assigned to this specific pet)', () => {
    expect(
      canCreateRecordForPet({ isSuperadmin: false, isAssignedVet: false, isVetLinkedToOwner: true })
    ).toBe(true)
  })

  it('denies a vet with neither an assignment to the pet nor a link to its owner', () => {
    expect(
      canCreateRecordForPet({ isSuperadmin: false, isAssignedVet: false, isVetLinkedToOwner: false })
    ).toBe(false)
  })

  it('allows superadmin regardless of assignment or owner link', () => {
    expect(
      canCreateRecordForPet({ isSuperadmin: true, isAssignedVet: false, isVetLinkedToOwner: false })
    ).toBe(true)
  })
})

describe('canAffiliateOwner', () => {
  it('allows a vet linked to the owner', () => {
    expect(canAffiliateOwner({ isSuperadmin: false, isVetLinkedToOwner: true })).toBe(true)
  })

  it('denies a vet not linked to the owner', () => {
    expect(canAffiliateOwner({ isSuperadmin: false, isVetLinkedToOwner: false })).toBe(false)
  })

  it('allows superadmin regardless of owner link', () => {
    expect(canAffiliateOwner({ isSuperadmin: true, isVetLinkedToOwner: false })).toBe(true)
  })
})

/**
 * A real DB error while resolving the owner link (for either
 * canAffiliateOwner's or decideAssign's caller) must surface as a 500, never
 * collapse into a false denial — this exact contract is exercised end to end
 * in vet-owner-link.test.ts ("surfaces a real DB error instead of collapsing
 * it into a false denial"), since both callers only invoke the pure decision
 * above after confirming `isVetLinkedToOwner(...).error === null`.
 */
