import { describe, it, expect } from 'vitest'
import { isValidLatLng, obfuscateCoords } from '../geo'

describe('geo helpers', () => {
  it('validates latitude and longitude boundaries', () => {
    expect(isValidLatLng(40.4168, -3.7038)).toBe(true)
    expect(isValidLatLng(91, 0)).toBe(false)
    expect(isValidLatLng(0, 181)).toBe(false)
    expect(isValidLatLng(NaN, -3.7)).toBe(false)
  })

  it('obfuscates exact coordinates onto an approximate ~1.1km grid', () => {
    expect(obfuscateCoords({ lat: 40.416775, lng: -3.70379 })).toEqual({
      lat: 40.42,
      lng: -3.7,
    })
    expect(obfuscateCoords(null)).toBeNull()
    expect(obfuscateCoords({ lat: 95, lng: 0 })).toBeNull()
  })
})
