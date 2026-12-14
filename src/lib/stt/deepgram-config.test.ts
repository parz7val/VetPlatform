import { describe, it, expect } from 'vitest'
import { buildDeepgramQuery } from './deepgram-config'

describe('buildDeepgramQuery — modality-conditional diarize param', () => {
  it('omits `diarize` entirely by default (videollamada byte-identical to shipped slice-1 query)', () => {
    const query = buildDeepgramQuery(16000)
    expect(query).not.toContain('diarize')
  })

  it('omits `diarize` entirely when explicitly false', () => {
    const query = buildDeepgramQuery(16000, undefined, false)
    expect(query).not.toContain('diarize')
  })

  it('appends `diarize=true` only when the flag is true', () => {
    const query = buildDeepgramQuery(16000, undefined, true)
    const params = new URLSearchParams(query)
    expect(params.get('diarize')).toBe('true')
  })

  it('videollamada (no diarize) query is byte-identical regardless of the new param being present in the signature', () => {
    const withoutFlag = buildDeepgramQuery(16000, ['perro', 'gato'])
    const withFalseFlag = buildDeepgramQuery(16000, ['perro', 'gato'], false)
    expect(withoutFlag).toBe(withFalseFlag)
  })

  it('keeps keyterms working alongside diarize=true (presencial path)', () => {
    const query = buildDeepgramQuery(16000, ['perro', 'gato'], true)
    const params = new URLSearchParams(query)
    expect(params.get('diarize')).toBe('true')
    expect(params.getAll('keywords')).toEqual(['perro', 'gato'])
  })
})
