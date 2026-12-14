import { describe, it, expect } from 'vitest'
import { chunkText } from './chunk'

describe('chunkText', () => {
  it('devuelve [] para entrada vacía o solo espacios', () => {
    expect(chunkText('')).toEqual([])
    expect(chunkText('   \n\n  ')).toEqual([])
  })

  it('un texto corto produce exactamente un chunk con índice 0', () => {
    const result = chunkText('Hola mundo.', { maxChars: 100 })
    expect(result).toEqual([{ index: 0, content: 'Hola mundo.' }])
  })

  it('es determinista: mismas entradas → misma salida', () => {
    const text = 'Párrafo uno con algo de texto.\n\nPárrafo dos también con texto.\n\nY un tercero.'
    const opts = { maxChars: 40, overlapChars: 8 }
    expect(chunkText(text, opts)).toEqual(chunkText(text, opts))
  })

  it('separa párrafos en chunks distintos cuando no caben juntos', () => {
    const a = 'A'.repeat(10)
    const b = 'B'.repeat(10)
    const result = chunkText(`${a}\n\n${b}`, { maxChars: 12, overlapChars: 0 })
    expect(result).toEqual([
      { index: 0, content: a },
      { index: 1, content: b },
    ])
  })

  it('sin solape, ningún chunk base excede maxChars', () => {
    const paragraphs = Array.from({ length: 8 }, (_, i) => `Párrafo ${i} ${'palabra '.repeat(6).trim()}.`)
    const result = chunkText(paragraphs.join('\n\n'), { maxChars: 60, overlapChars: 0 })
    expect(result.length).toBeGreaterThan(1)
    for (const chunk of result) {
      expect(chunk.content.length).toBeLessThanOrEqual(60)
    }
  })

  it('los índices son consecutivos empezando en 0', () => {
    const result = chunkText(Array.from({ length: 5 }, () => 'X'.repeat(10)).join('\n\n'), {
      maxChars: 12,
      overlapChars: 0,
    })
    expect(result.map((c) => c.index)).toEqual([0, 1, 2, 3, 4])
  })

  it('antepone el solape a los chunks posteriores al primero', () => {
    const a = 'A'.repeat(10)
    const b = 'B'.repeat(10)
    const result = chunkText(`${a}\n\n${b}`, { maxChars: 12, overlapChars: 4 })
    expect(result[0].content).toBe(a)
    // últimos 4 chars de "AAAAAAAAAA" (sin espacios) + separador + chunk b
    expect(result[1].content).toBe(`AAAA ${b}`)
  })

  it('el solape se corta en frontera de palabra', () => {
    const first = 'uno dos tres cuatro'
    const second = 'segundo bloque de texto'
    // maxChars fuerza dos chunks; overlap 8 toma "s cuatro" → tras el 1er espacio: "cuatro"
    const result = chunkText(`${first}\n\n${second}`, { maxChars: 24, overlapChars: 8 })
    expect(result).toHaveLength(2)
    expect(result[1].content.startsWith('cuatro ')).toBe(true)
  })

  it('trocea de forma dura una palabra más larga que maxChars', () => {
    const result = chunkText('x'.repeat(30), { maxChars: 10, overlapChars: 0 })
    expect(result).toHaveLength(3)
    for (const chunk of result) {
      expect(chunk.content.length).toBe(10)
    }
  })

  it('divide un párrafo largo por frases antes que por palabras', () => {
    const paragraph = 'Primera frase corta. Segunda frase también corta. Tercera frase final aquí.'
    const result = chunkText(paragraph, { maxChars: 30, overlapChars: 0 })
    expect(result.length).toBeGreaterThan(1)
    for (const chunk of result) {
      expect(chunk.content.length).toBeLessThanOrEqual(30)
    }
  })

  it('limita el solape a la mitad de maxChars (garantiza progreso)', () => {
    const a = 'A'.repeat(10)
    const b = 'B'.repeat(10)
    // overlapChars 100 se recorta a floor(12/2)=6 → últimos 6 de "AAAAAAAAAA"
    const result = chunkText(`${a}\n\n${b}`, { maxChars: 12, overlapChars: 100 })
    expect(result[1].content).toBe(`AAAAAA ${b}`)
  })
})
