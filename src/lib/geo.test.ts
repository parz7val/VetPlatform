import { describe, it, expect } from 'vitest'
import { parseEWKBPoint, extractCoords, isValidLatLng } from './geo'

describe('isValidLatLng', () => {
  it('validates correct latitude and longitude values', () => {
    expect(isValidLatLng(40.416785, -3.70379)).toBe(true)
    expect(isValidLatLng(-90, -180)).toBe(true)
    expect(isValidLatLng(90, 180)).toBe(true)
    expect(isValidLatLng(0, 0)).toBe(true)
  })

  it('rejects out of range latitude or longitude values', () => {
    expect(isValidLatLng(90.1, 0)).toBe(false)
    expect(isValidLatLng(-90.001, 0)).toBe(false)
    expect(isValidLatLng(0, 180.1)).toBe(false)
    expect(isValidLatLng(0, -180.1)).toBe(false)
    expect(isValidLatLng(999, -300)).toBe(false)
  })

  it('rejects non-numeric or non-finite inputs', () => {
    expect(isValidLatLng(NaN, 0)).toBe(false)
    expect(isValidLatLng(0, Infinity)).toBe(false)
    expect(isValidLatLng('-40', 3)).toBe(false)
    expect(isValidLatLng(null, undefined)).toBe(false)
  })
})

describe('parseEWKBPoint', () => {
  it('parses valid EWKB hex strings correctly', () => {
    // PostGIS EWKB SRID 4326 Point hex:
    // 0101000020E6100000 6D97CA1667A10DC0 CC46EE976B354440
    const hex = '0101000020E61000006D97CA1667A10DC0CC46EE976B354440'
    const res = parseEWKBPoint(hex)
    expect(res).not.toBeNull()
    expect(res?.lat).toBeCloseTo(40.417346, 4)
    expect(res?.lng).toBeCloseTo(-3.70379, 4)
  })

  it('returns null for invalid hex or out-of-bounds coords', () => {
    expect(parseEWKBPoint('')).toBeNull()
    expect(parseEWKBPoint('invalid_hex')).toBeNull()
  })
})

describe('extractCoords', () => {
  it('extracts coords from EWKB string', () => {
    const hex = '0101000020E61000006D97CA1667A10DC0CC46EE976B354440'
    const res = extractCoords(hex)
    expect(res).not.toBeNull()
    expect(res?.lat).toBeCloseTo(40.417346, 4)
  })

  it('extracts valid coords from GeoJSON point object', () => {
    const geojson = { type: 'Point', coordinates: [-3.70379, 40.416785] }
    const res = extractCoords(geojson)
    expect(res).toEqual({ lat: 40.416785, lng: -3.70379 })
  })

  it('returns null for invalid GeoJSON or out of range coords', () => {
    expect(extractCoords({ coordinates: [-200, 40] })).toBeNull()
    expect(extractCoords({ coordinates: [-3.7, 95] })).toBeNull()
    expect(extractCoords(null)).toBeNull()
  })

  it('handles extreme boundary values (90.1, -180.1, NaN, Infinity, null, objects)', () => {
    expect(isValidLatLng(90.1, -180.1)).toBe(false)
    expect(isValidLatLng(-90.1, 180.1)).toBe(false)
    expect(isValidLatLng(NaN, NaN)).toBe(false)
    expect(isValidLatLng(Infinity, -Infinity)).toBe(false)
    expect(isValidLatLng(null, null)).toBe(false)
    expect(isValidLatLng(undefined, undefined)).toBe(false)
  })

  it('handles malformed GeoJSON coordinates in extractCoords', () => {
    expect(extractCoords({ coordinates: [] })).toBeNull()
    expect(extractCoords({ coordinates: [10] })).toBeNull()
    expect(extractCoords({ coordinates: [NaN, 40] })).toBeNull()
    expect(extractCoords({ coordinates: [10, Infinity] })).toBeNull()
    expect(extractCoords({ coordinates: ['-3.7', '40.4'] })).toBeNull()
    expect(extractCoords({ coordinates: null })).toBeNull()
    expect(extractCoords({ coordinates: {} })).toBeNull()
    expect(extractCoords({ lat: 40.416785, lng: -3.70379 })).toBeNull()
  })

  it('handles invalid hex string lengths and characters in parseEWKBPoint', () => {
    expect(parseEWKBPoint('0101000020E6100000' + 'Z'.repeat(32))).toBeNull()
    expect(parseEWKBPoint('0101000020E6100000' + '0'.repeat(31))).toBeNull()
    expect(parseEWKBPoint(12345 as any)).toBeNull()
  })
})
