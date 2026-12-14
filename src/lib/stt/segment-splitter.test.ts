import { describe, it, expect } from 'vitest'
import { splitFinalBySpeaker, type DiarizedWord } from './segment-splitter'

function word(overrides: Partial<DiarizedWord>): DiarizedWord {
  return { word: 'w', speaker: 0, start: 0, end: 0, ...overrides }
}

describe('splitFinalBySpeaker', () => {
  it('returns [] for empty input', () => {
    expect(splitFinalBySpeaker([])).toEqual([])
  })

  it('a single-speaker result yields exactly one segment', () => {
    const words: DiarizedWord[] = [
      word({ word: 'hola', speaker: 0, start: 0, end: 0.3 }),
      word({ word: 'doctora', speaker: 0, start: 0.3, end: 0.8 }),
    ]
    const segments = splitFinalBySpeaker(words)
    expect(segments).toHaveLength(1)
    expect(segments[0]).toEqual({
      speakerIndex: 0,
      text: 'hola doctora',
      startMs: 0,
      endMs: 800,
      wordCount: 2,
    })
  })

  it('splits interleaved speakers within one final into N contiguous runs', () => {
    const words: DiarizedWord[] = [
      word({ word: 'hola', speaker: 0, start: 0, end: 0.2 }),
      word({ word: 'doctora', speaker: 0, start: 0.2, end: 0.5 }),
      word({ word: 'buenas', speaker: 1, start: 0.6, end: 0.9 }),
      word({ word: 'tardes', speaker: 1, start: 0.9, end: 1.2 }),
      word({ word: 'que', speaker: 0, start: 1.3, end: 1.4 }),
      word({ word: 'tal', speaker: 0, start: 1.4, end: 1.6 }),
    ]
    const segments = splitFinalBySpeaker(words)
    expect(segments).toHaveLength(3)
    expect(segments.map((s) => s.speakerIndex)).toEqual([0, 1, 0])
    expect(segments[0]).toEqual({ speakerIndex: 0, text: 'hola doctora', startMs: 0, endMs: 500, wordCount: 2 })
    expect(segments[1]).toEqual({ speakerIndex: 1, text: 'buenas tardes', startMs: 600, endMs: 1200, wordCount: 2 })
    expect(segments[2]).toEqual({ speakerIndex: 0, text: 'que tal', startMs: 1300, endMs: 1600, wordCount: 2 })
  })

  it('merges consecutive same-speaker words into a single run, never fragmenting unnecessarily', () => {
    const words: DiarizedWord[] = Array.from({ length: 5 }, (_, i) =>
      word({ word: `w${i}`, speaker: 2, start: i * 0.1, end: (i + 1) * 0.1 })
    )
    const segments = splitFinalBySpeaker(words)
    expect(segments).toHaveLength(1)
    expect(segments[0].wordCount).toBe(5)
    expect(segments[0].speakerIndex).toBe(2)
  })

  it('prefers punctuated_word over word when building segment text', () => {
    const words: DiarizedWord[] = [
      word({ word: 'hola', punctuated_word: 'Hola,', speaker: 0, start: 0, end: 0.2 }),
      word({ word: 'doctora', punctuated_word: 'doctora.', speaker: 0, start: 0.2, end: 0.5 }),
    ]
    const segments = splitFinalBySpeaker(words)
    expect(segments[0].text).toBe('Hola, doctora.')
  })

  it('F14: a word with a non-numeric speaker never keys/starts a run — it attaches to the currently open run', () => {
    const words: DiarizedWord[] = [
      word({ word: 'hola', speaker: 0, start: 0, end: 0.2 }),
      word({ word: 'mundo', speaker: undefined as unknown as number, start: 0.2, end: 0.4 }),
      word({ word: 'doctora', speaker: 0, start: 0.4, end: 0.6 }),
    ]
    const segments = splitFinalBySpeaker(words)
    expect(segments).toHaveLength(1)
    expect(segments[0].speakerIndex).toBe(0)
    expect(segments[0].text).toBe('hola mundo doctora')
  })

  it('F14: leading words with a non-numeric speaker are PREPENDED to the first run (observed live: Deepgram emits speaker:null intermittently — dropping them ate real utterance text)', () => {
    const words: DiarizedWord[] = [
      word({ word: 'Luna', speaker: undefined as unknown as number, start: 0, end: 0.1 }),
      word({ word: 'presenta', speaker: 0, start: 0.1, end: 0.3 }),
    ]
    const segments = splitFinalBySpeaker(words)
    expect(segments).toHaveLength(1)
    expect(segments[0].speakerIndex).toBe(0)
    expect(segments[0].text).toBe('Luna presenta')
  })

  it('F14: a final whose words ALL lack a numeric speaker yields NO segments (caller must fall back to an unsplit entry so text is not lost)', () => {
    const words: DiarizedWord[] = [
      word({ word: 'de', speaker: null as unknown as number, start: 0, end: 0.1 }),
      word({ word: 'peso', speaker: undefined as unknown as number, start: 0.1, end: 0.3 }),
    ]
    expect(splitFinalBySpeaker(words)).toEqual([])
  })

  it('F14: a non-numeric speaker never opens/splits a NEW run by itself between two different established speakers', () => {
    const words: DiarizedWord[] = [
      word({ word: 'hola', speaker: 0, start: 0, end: 0.2 }),
      word({ word: 'x', speaker: NaN, start: 0.2, end: 0.3 }),
      word({ word: 'buenas', speaker: 1, start: 0.3, end: 0.5 }),
    ]
    const segments = splitFinalBySpeaker(words)
    expect(segments.map((s) => s.speakerIndex)).toEqual([0, 1])
    expect(segments[0].text).toBe('hola x')
    expect(segments[1].text).toBe('buenas')
  })
})
