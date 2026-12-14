import { describe, it, expect } from 'vitest'
import { normalizeContent, splitParagraphs } from './normalize'

describe('normalizeContent', () => {
  it('devuelve cadena vacía para entrada vacía', () => {
    expect(normalizeContent('')).toBe('')
  })

  it('convierte CRLF y CR a LF', () => {
    expect(normalizeContent('a\r\nb\rc')).toBe('a\nb\nc')
  })

  it('elimina caracteres de ancho cero', () => {
    expect(normalizeContent('ho\u200Bla\uFEFF')).toBe('hola')
  })

  it('sustituye espacios no separables por espacio normal', () => {
    expect(normalizeContent('hola\u00A0mundo')).toBe('hola mundo')
  })

  it('colapsa espacios y tabs horizontales consecutivos', () => {
    expect(normalizeContent('hola     \t  mundo')).toBe('hola mundo')
  })

  it('recorta el espacio al final de cada línea', () => {
    expect(normalizeContent('hola   \nmundo   ')).toBe('hola\nmundo')
  })

  it('colapsa 3+ líneas en blanco a una sola separación de párrafo', () => {
    expect(normalizeContent('a\n\n\n\n\nb')).toBe('a\n\nb')
  })

  it('recorta espacios en blanco al inicio y fin del documento', () => {
    expect(normalizeContent('\n\n  hola  \n\n')).toBe('hola')
  })

  it('aplica normalización Unicode NFC', () => {
    const decomposed = 'a\u0301' // "á" descompuesta
    const composed = '\u00E1' // "á" precompuesta
    expect(normalizeContent(decomposed)).toBe(normalizeContent(composed))
  })

  it('es idempotente: normalizar dos veces == una vez', () => {
    const messy = '  Hola\r\n\r\n\r\nmundo\u00A0\u200Bcruel   \n\n\n  fin  '
    const once = normalizeContent(messy)
    expect(normalizeContent(once)).toBe(once)
  })
})

describe('splitParagraphs', () => {
  it('devuelve [] para entrada vacía', () => {
    expect(splitParagraphs('')).toEqual([])
  })

  it('divide por líneas en blanco y descarta párrafos vacíos', () => {
    expect(splitParagraphs('uno\n\ndos\n\n\n\ntres')).toEqual(['uno', 'dos', 'tres'])
  })

  it('trata un bloque de una sola línea como un párrafo', () => {
    expect(splitParagraphs('línea única')).toEqual(['línea única'])
  })
})
