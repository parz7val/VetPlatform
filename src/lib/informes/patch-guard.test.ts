import { describe, it, expect } from 'vitest'
import { evaluatePatch } from './patch-guard'

describe('evaluatePatch', () => {
  it('allows editing content fields on a draft', () => {
    const decision = evaluatePatch(
      { is_published: false },
      { diagnosis: 'Otitis externa', treatment: 'Limpieza + antibiótico tópico' }
    )
    expect(decision.allow).toBe(true)
    if (decision.allow) {
      expect(decision.action).toBe('update')
      expect(decision.contentPatch).toEqual({
        diagnosis: 'Otitis externa',
        treatment: 'Limpieza + antibiótico tópico',
      })
    }
  })

  it('rejects content edits on a published record with 409 RECORD_PUBLISHED', () => {
    const decision = evaluatePatch(
      { is_published: true },
      { diagnosis: 'Cambio no autorizado' }
    )
    expect(decision.allow).toBe(false)
    if (!decision.allow) {
      expect(decision.status).toBe(409)
      expect(decision.code).toBe('RECORD_PUBLISHED')
    }
  })

  it('rejects unpublishing a published record with 409 PUBLISH_IS_TERMINAL', () => {
    const decision = evaluatePatch({ is_published: true }, { is_published: false })
    expect(decision.allow).toBe(false)
    if (!decision.allow) {
      expect(decision.status).toBe(409)
      expect(decision.code).toBe('PUBLISH_IS_TERMINAL')
    }
  })

  it('allows publishing a draft', () => {
    const decision = evaluatePatch({ is_published: false }, { is_published: true })
    expect(decision.allow).toBe(true)
    if (decision.allow) {
      expect(decision.action).toBe('publish')
      expect(decision.is_published).toBe(true)
    }
  })

  it('allows a draft-to-publish request that also applies content edits', () => {
    const decision = evaluatePatch(
      { is_published: false },
      { is_published: true, medications: [{ name: 'Amoxicilina', dose: '250mg' }] }
    )
    expect(decision.allow).toBe(true)
    if (decision.allow) {
      expect(decision.action).toBe('publish')
      expect(decision.contentPatch).toEqual({ medications: [{ name: 'Amoxicilina', dose: '250mg' }] })
    }
  })

  it('treats a re-sent is_published:true on an already-published record as an idempotent noop', () => {
    const decision = evaluatePatch({ is_published: true }, { is_published: true })
    expect(decision.allow).toBe(true)
    if (decision.allow) {
      expect(decision.action).toBe('noop')
      expect(decision.contentPatch).toEqual({})
    }
  })

  it('rejects an empty or non-allowlisted-only patch with 400 EMPTY_PATCH', () => {
    const decision = evaluatePatch({ is_published: false }, { id: 'attempt-to-escalate', vet_id: 'other-vet' })
    expect(decision.allow).toBe(false)
    if (!decision.allow) {
      expect(decision.status).toBe(400)
      expect(decision.code).toBe('EMPTY_PATCH')
    }
  })

  it('rejects a non-boolean is_published with 400 INVALID_IS_PUBLISHED', () => {
    const decision = evaluatePatch({ is_published: false }, { is_published: 'true' })
    expect(decision.allow).toBe(false)
    if (!decision.allow) {
      expect(decision.status).toBe(400)
      expect(decision.code).toBe('INVALID_IS_PUBLISHED')
    }
  })

  it('treats a NULL is_published row as a draft (legacy rows created before the column had a default)', () => {
    // The route converts `existingRecord.is_published === true` before calling
    // evaluatePatch, so a NULL row always arrives here as `false`. This test
    // locks that in defensively at the function boundary too: even if a caller
    // ever forwarded NULL directly, JS falsy-ness must still route it through
    // the draft branch, not the published branch.
    const decision = evaluatePatch(
      { is_published: null as unknown as boolean },
      { diagnosis: 'Otitis externa' }
    )
    expect(decision.allow).toBe(true)
    if (decision.allow) {
      expect(decision.action).toBe('update')
    }
  })

  it('allows publishing a draft with a NULL is_published row', () => {
    const decision = evaluatePatch(
      { is_published: null as unknown as boolean },
      { is_published: true }
    )
    expect(decision.allow).toBe(true)
    if (decision.allow) {
      expect(decision.action).toBe('publish')
    }
  })

  it('never lets id/vet_id/pet_id leak into the content patch', () => {
    const decision = evaluatePatch(
      { is_published: false },
      { id: 'x', vet_id: 'y', pet_id: 'z', reason: 'Chequeo anual' }
    )
    expect(decision.allow).toBe(true)
    if (decision.allow) {
      expect(decision.contentPatch).toEqual({ reason: 'Chequeo anual' })
      expect(decision.contentPatch).not.toHaveProperty('id')
      expect(decision.contentPatch).not.toHaveProperty('vet_id')
      expect(decision.contentPatch).not.toHaveProperty('pet_id')
    }
  })
})
