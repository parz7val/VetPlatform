export interface LatLng {
  lat: number
  lng: number
}

export function isValidLatLng(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  )
}

/**
 * Parses a PostGIS EWKB (Extended Well-Known Binary) hex string into latitude/longitude coordinates.
 * PostgREST returns geography columns as hex strings by default.
 */
export function parseEWKBPoint(hex: string): LatLng | null {
  if (!hex || typeof hex !== 'string' || hex.length < 50 || !/^[0-9a-fA-F]+$/.test(hex)) return null
  try {
    const isLittleEndian = hex.substring(0, 2) === '01'
    const xHex = hex.substring(18, 34)
    const yHex = hex.substring(34, 50)
    
    const parseDouble = (hexStr: string) => {
      const bytes = new Uint8Array(8)
      for (let i = 0; i < 8; i++) {
        const byteIndex = isLittleEndian ? i : 7 - i
        bytes[byteIndex] = parseInt(hexStr.substring(i * 2, i * 2 + 2), 16)
      }
      return new DataView(bytes.buffer).getFloat64(0, true)
    }
    
    const lng = parseDouble(xHex)
    const lat = parseDouble(yHex)
    
    if (!isValidLatLng(lat, lng)) return null
    return { lat, lng }
  } catch (e) {
    console.error('Error parsing EWKB Point:', e)
    return null
  }
}

/**
 * Extracts coordinates from a PostGIS value which can be either a hex EWKB string
 * or a GeoJSON object (depending on PostgREST configuration/caching).
 */
export function extractCoords(location: any): LatLng | null {
  if (!location) return null
  
  if (typeof location === 'string') {
    return parseEWKBPoint(location)
  }
  
  if (typeof location === 'object' && Array.isArray(location.coordinates)) {
    const [lng, lat] = location.coordinates
    if (isValidLatLng(lat, lng)) {
      return { lat, lng }
    }
  }
  
  return null
}

/**
 * Obfuscates exact coordinates onto an approximate ~1.1km grid (2 decimal places)
 * to preserve veterinarian location privacy on public directory endpoints.
 */
export function obfuscateCoords(coords: LatLng | null): LatLng | null {
  if (!coords || !isValidLatLng(coords.lat, coords.lng)) return null
  return {
    lat: Math.round(coords.lat * 100) / 100,
    lng: Math.round(coords.lng * 100) / 100,
  }
}
