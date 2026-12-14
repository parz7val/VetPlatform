import { describe, it, expect } from 'vitest'
import { decideAssign } from './assign-authorization'

describe('decideAssign', () => {
  it('allows self-assign when the caller is linked to the owner', () => {
    expect(
      decideAssign({
        isSuperadmin: false,
        targetVetId: 'vet-1',
        callerId: 'vet-1',
        currentAssignedVetId: null,
        isLinkedToOwner: true,
      })
    ).toEqual({ allowed: true })
  })

  it('denies self-assign when the caller is not linked to the owner', () => {
    expect(
      decideAssign({
        isSuperadmin: false,
        targetVetId: 'vet-1',
        callerId: 'vet-1',
        currentAssignedVetId: null,
        isLinkedToOwner: false,
      })
    ).toEqual({ allowed: false, reason: 'unlinked-owner' })
  })

  it('denies assigning the pet to a different vet than the caller', () => {
    expect(
      decideAssign({
        isSuperadmin: false,
        targetVetId: 'vet-2',
        callerId: 'vet-1',
        currentAssignedVetId: null,
        isLinkedToOwner: true,
      })
    ).toEqual({ allowed: false, reason: 'cross-vet' })
  })

  it('allows clearing an assignment the caller currently holds', () => {
    expect(
      decideAssign({
        isSuperadmin: false,
        targetVetId: null,
        callerId: 'vet-1',
        currentAssignedVetId: 'vet-1',
        isLinkedToOwner: false,
      })
    ).toEqual({ allowed: true })
  })

  it('denies clearing an assignment held by another vet', () => {
    expect(
      decideAssign({
        isSuperadmin: false,
        targetVetId: null,
        callerId: 'vet-1',
        currentAssignedVetId: 'vet-2',
        isLinkedToOwner: false,
      })
    ).toEqual({ allowed: false, reason: 'foreign-clear' })
  })

  it('allows superadmin regardless of link, target, or current assignment', () => {
    expect(
      decideAssign({
        isSuperadmin: true,
        targetVetId: 'vet-2',
        callerId: 'vet-1',
        currentAssignedVetId: 'vet-3',
        isLinkedToOwner: false,
      })
    ).toEqual({ allowed: true })
  })
})
