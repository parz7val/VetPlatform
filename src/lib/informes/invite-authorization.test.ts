import { describe, it, expect } from 'vitest'
import { decideInvitePet } from './invite-authorization'

describe('decideInvitePet', () => {
  it('allows a vet bootstrapping an ownerless pet assigned to them', () => {
    expect(
      decideInvitePet({
        isSuperadmin: false,
        petExists: true,
        petOwnerId: null,
        petAssignedVetId: 'vet-1',
        inviterProfileId: 'vet-1',
        inviterIsVet: true,
        invitedEmail: 'owner@example.com',
        currentOwnerEmail: null,
      })
    ).toEqual({ allow: true })
  })

  it('denies bootstrapping an ownerless pet assigned to a different vet', () => {
    expect(
      decideInvitePet({
        isSuperadmin: false,
        petExists: true,
        petOwnerId: null,
        petAssignedVetId: 'vet-2',
        inviterProfileId: 'vet-1',
        inviterIsVet: true,
        invitedEmail: 'owner@example.com',
        currentOwnerEmail: null,
      })
    ).toEqual({ deny: true, status: 403, code: 'not-assigned-vet' })
  })

  it('denies bootstrapping an ownerless pet by a non-vet', () => {
    expect(
      decideInvitePet({
        isSuperadmin: false,
        petExists: true,
        petOwnerId: null,
        petAssignedVetId: 'vet-1',
        inviterProfileId: 'vet-1',
        inviterIsVet: false,
        invitedEmail: 'owner@example.com',
        currentOwnerEmail: null,
      })
    ).toEqual({ deny: true, status: 403, code: 'not-assigned-vet' })
  })

  it('allows re-linking (resend) when the invited email matches the current owner\'s email', () => {
    expect(
      decideInvitePet({
        isSuperadmin: false,
        petExists: true,
        petOwnerId: 'owner-1',
        petAssignedVetId: 'vet-1',
        inviterProfileId: 'vet-1',
        inviterIsVet: true,
        invitedEmail: '  Owner@Example.com  ',
        currentOwnerEmail: 'owner@example.com',
      })
    ).toEqual({ allow: true })
  })

  it('denies takeover when the invited email differs from the current owner\'s email', () => {
    expect(
      decideInvitePet({
        isSuperadmin: false,
        petExists: true,
        petOwnerId: 'owner-1',
        petAssignedVetId: 'vet-1',
        inviterProfileId: 'vet-1',
        inviterIsVet: true,
        invitedEmail: 'attacker@example.com',
        currentOwnerEmail: 'owner@example.com',
      })
    ).toEqual({ deny: true, status: 403, code: 'takeover' })
  })

  it('allows superadmin regardless of ownership, assignment, or invited email', () => {
    expect(
      decideInvitePet({
        isSuperadmin: true,
        petExists: true,
        petOwnerId: 'owner-1',
        petAssignedVetId: 'vet-2',
        inviterProfileId: 'vet-1',
        inviterIsVet: true,
        invitedEmail: 'attacker@example.com',
        currentOwnerEmail: 'owner@example.com',
      })
    ).toEqual({ allow: true })
  })

  it('denies when the pet does not exist, with a 404', () => {
    expect(
      decideInvitePet({
        isSuperadmin: false,
        petExists: false,
        petOwnerId: null,
        petAssignedVetId: null,
        inviterProfileId: 'vet-1',
        inviterIsVet: true,
        invitedEmail: 'owner@example.com',
        currentOwnerEmail: null,
      })
    ).toEqual({ deny: true, status: 404, code: 'not-found' })
  })
})
