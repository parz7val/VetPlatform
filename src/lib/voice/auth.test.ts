import { describe, it, expect } from 'vitest'
import { isValidInternalSecret, timingSafeEqualStr } from './auth'

describe('timingSafeEqualStr', () => {
  it('devuelve true para cadenas idénticas', () => {
    expect(timingSafeEqualStr('abc123', 'abc123')).toBe(true)
  })

  it('devuelve false para cadenas distintas de igual longitud', () => {
    expect(timingSafeEqualStr('abc123', 'abc124')).toBe(false)
  })

  it('devuelve false para longitudes distintas', () => {
    expect(timingSafeEqualStr('abc', 'abcd')).toBe(false)
  })

  it('devuelve false ante entradas no string', () => {
    // @ts-expect-error prueba defensiva de runtime
    expect(timingSafeEqualStr(undefined, 'abc')).toBe(false)
    // @ts-expect-error prueba defensiva de runtime
    expect(timingSafeEqualStr('abc', null)).toBe(false)
  })
})

describe('isValidInternalSecret', () => {
  it('valida cuando el secreto proporcionado coincide con el esperado', () => {
    expect(isValidInternalSecret('super-secret', 'super-secret')).toBe(true)
  })

  it('es fail-closed si el secreto esperado no está configurado', () => {
    expect(isValidInternalSecret('anything', '')).toBe(false)
    expect(isValidInternalSecret('anything', undefined)).toBe(false)
    expect(isValidInternalSecret('anything', null)).toBe(false)
  })

  it('es fail-closed si no se proporciona secreto', () => {
    expect(isValidInternalSecret('', 'expected')).toBe(false)
    expect(isValidInternalSecret(undefined, 'expected')).toBe(false)
    expect(isValidInternalSecret(null, 'expected')).toBe(false)
  })

  it('rechaza secretos que no coinciden', () => {
    expect(isValidInternalSecret('wrong', 'expected-secret')).toBe(false)
  })
})
