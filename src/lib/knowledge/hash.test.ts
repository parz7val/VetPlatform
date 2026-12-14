import { describe, it, expect } from 'vitest'
import { contentHash, versionContentHash } from './hash'

describe('contentHash', () => {
  it('coincide con el SHA-256 conocido de "abc"', () => {
    expect(contentHash('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })

  it('es determinista para la misma entrada', () => {
    expect(contentHash('hola mundo')).toBe(contentHash('hola mundo'))
  })

  it('cambia si cambia el contenido', () => {
    expect(contentHash('a')).not.toBe(contentHash('b'))
  })

  it('devuelve un hex de 64 caracteres', () => {
    expect(contentHash('cualquier cosa')).toMatch(/^[0-9a-f]{64}$/)
  })
})

describe('versionContentHash', () => {
  it('incorpora el número de chunks en el hash', () => {
    expect(versionContentHash('abc', 1)).toBe(contentHash('1:abc'))
    expect(versionContentHash('abc', 2)).toBe(contentHash('2:abc'))
  })

  it('distingue el mismo texto con distinto troceado', () => {
    expect(versionContentHash('mismo texto', 3)).not.toBe(versionContentHash('mismo texto', 4))
  })
})
