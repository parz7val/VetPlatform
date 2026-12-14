import { describe, it, expect } from 'vitest'
import { filterSafePetIdsForOwnershipSync } from './invite-accept-filter'

describe('filterSafePetIdsForOwnershipSync', () => {
  it('keeps an ownerless pet', () => {
    expect(
      filterSafePetIdsForOwnershipSync([{ id: 'pet-1', owner_id: null }], 'owner-1')
    ).toEqual(['pet-1'])
  })

  it('keeps a pet already owned by the accepting profile (idempotent re-accept)', () => {
    expect(
      filterSafePetIdsForOwnershipSync([{ id: 'pet-1', owner_id: 'owner-1' }], 'owner-1')
    ).toEqual(['pet-1'])
  })

  it('skips a pet owned by someone else', () => {
    expect(
      filterSafePetIdsForOwnershipSync([{ id: 'pet-1', owner_id: 'owner-2' }], 'owner-1')
    ).toEqual([])
  })

  it('filters a mixed batch, keeping only the safe pets', () => {
    expect(
      filterSafePetIdsForOwnershipSync(
        [
          { id: 'pet-1', owner_id: null },
          { id: 'pet-2', owner_id: 'owner-1' },
          { id: 'pet-3', owner_id: 'owner-2' },
        ],
        'owner-1'
      )
    ).toEqual(['pet-1', 'pet-2'])
  })
})
