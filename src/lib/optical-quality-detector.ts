import { PNG } from 'pngjs'
import jpeg from 'jpeg-js'

export interface OpticalQualityResult {
  isAcceptable: boolean
  errorCode?: 'OPTICAL_GLARE_DETECTED' | 'OPTICAL_UNDEREXPOSURE' | 'OPTICAL_OVEREXPOSURE' | 'OPTICAL_RESOLUTION_LOW'
  errorMessage?: string
  width: number
  height: number
  averageLuminance: number
  centralGlareRatio: number
  maxHotspotGlareRatio: number
  elapsedMs: number
}

export interface OpticalQualityOptions {
  minWidth?: number
  minHeight?: number
  minLuminance?: number
  maxLuminance?: number
  maxCentralGlareRatio?: number
  maxHotspotGlareRatio?: number
}

const DEFAULT_OPTIONS: Required<OpticalQualityOptions> = {
  minWidth: 900,
  minHeight: 900,
  minLuminance: 40,
  maxLuminance: 252,
  maxCentralGlareRatio: 0.05, // 5% de blanco puro saturado en el centro indica flash severo
  maxHotspotGlareRatio: 0.12, // 12% en un bloque local concentra el haz del flash
}

/**
 * Analizador óptico Pre-Flight en servidor (< 60 ms, 0 Tokens LLM).
 * Muestrea la luminancia y detecta reflejos especulares de flash o penumbra
 * antes de despachar la imagen al modelo de visión multimodal.
 */
export function analyzeOpticalQuality(
  buffer: Buffer,
  mimeType?: string,
  options?: OpticalQualityOptions
): OpticalQualityResult {
  const startTime = Date.now()
  const opts = { ...DEFAULT_OPTIONS, ...options }

  // 1. Omitir validación de histograma en documentos PDF nativos
  if (mimeType === 'application/pdf' || (buffer.length > 4 && buffer.toString('ascii', 0, 4) === '%PDF')) {
    return {
      isAcceptable: true,
      width: 0,
      height: 0,
      averageLuminance: 128,
      centralGlareRatio: 0,
      maxHotspotGlareRatio: 0,
      elapsedMs: Date.now() - startTime,
    }
  }

  let width = 0
  let height = 0
  let pixelData: Uint8Array | Buffer | null = null

  try {
    const isPng = (buffer.length > 8 && buffer[0] === 0x89 && buffer[1] === 0x50) || mimeType === 'image/png'
    if (isPng) {
      const png = PNG.sync.read(buffer)
      width = png.width
      height = png.height
      pixelData = png.data
    } else {
      // JPEG o fallback
      const decoded = jpeg.decode(buffer, { useTArray: true, formatAsRGBA: true })
      width = decoded.width
      height = decoded.height
      pixelData = decoded.data
    }
  } catch {
    // Si la imagen está corrupta o no es decodificable
    return {
      isAcceptable: false,
      errorCode: 'OPTICAL_RESOLUTION_LOW',
      errorMessage: 'El archivo de imagen está corrupto o tiene un formato no compatible.',
      width: 0,
      height: 0,
      averageLuminance: 0,
      centralGlareRatio: 0,
      maxHotspotGlareRatio: 0,
      elapsedMs: Date.now() - startTime,
    }
  }

  // 2. Validación dimensional básica
  const maxDim = Math.max(width, height)
  const minDim = Math.min(width, height)
  if (maxDim < opts.minWidth || minDim < opts.minHeight) {
    return {
      isAcceptable: false,
      errorCode: 'OPTICAL_RESOLUTION_LOW',
      errorMessage: `Resolución insuficiente (${width}x${height} px). El documento requiere al menos 1200x900 px para lectura clínica exacta.`,
      width,
      height,
      averageLuminance: 0,
      centralGlareRatio: 0,
      maxHotspotGlareRatio: 0,
      elapsedMs: Date.now() - startTime,
    }
  }

  // 3. Muestreo estocástico en la región central (15% a 85% de ancho y alto)
  const startX = Math.floor(width * 0.15)
  const endX = Math.floor(width * 0.85)
  const startY = Math.floor(height * 0.15)
  const endY = Math.floor(height * 0.85)

  let totalSampled = 0
  let centralGlarePixels = 0
  let sumLuminance = 0

  // División en 9 cuadrantes del centro para detectar hotspots locales de flash
  const gridRows = 3
  const gridCols = 3
  const gridTotal = Array.from({ length: 9 }, () => 0)
  const gridGlare = Array.from({ length: 9 }, () => 0)

  const step = Math.max(2, Math.floor(Math.min(width, height) / 300))

  for (let y = startY; y < endY; y += step) {
    const gridY = Math.min(2, Math.floor(((y - startY) / (endY - startY)) * gridRows))
    for (let x = startX; x < endX; x += step) {
      const gridX = Math.min(2, Math.floor(((x - startX) / (endX - startX)) * gridCols))
      const gridIdx = gridY * gridCols + gridX

      const idx = (width * y + x) << 2
      const r = pixelData[idx]
      const g = pixelData[idx + 1]
      const b = pixelData[idx + 2]

      // Luminancia estándar ITU-R BT.601
      const lum = 0.299 * r + 0.587 * g + 0.114 * b
      sumLuminance += lum
      totalSampled++
      gridTotal[gridIdx]++

      // Píxeles saturados en blanco puro (> 248)
      if (r > 248 && g > 248 && b > 248) {
        centralGlarePixels++
        gridGlare[gridIdx]++
      }
    }
  }

  const averageLuminance = totalSampled > 0 ? parseFloat((sumLuminance / totalSampled).toFixed(2)) : 0
  const centralGlareRatio = totalSampled > 0 ? parseFloat((centralGlarePixels / totalSampled).toFixed(4)) : 0

  let maxHotspotGlareRatio = 0
  for (let i = 0; i < 9; i++) {
    if (gridTotal[i] > 0) {
      const ratio = gridGlare[i] / gridTotal[i]
      if (ratio > maxHotspotGlareRatio) maxHotspotGlareRatio = ratio
    }
  }
  maxHotspotGlareRatio = parseFloat(maxHotspotGlareRatio.toFixed(4))

  const elapsedMs = Date.now() - startTime

  // 4. Reglas de Descarte Pre-Flight
  // A. Reflejo de Flash (Central > maxCentralGlareRatio O Hotspot local > maxHotspotGlareRatio)
  if (centralGlareRatio > opts.maxCentralGlareRatio || maxHotspotGlareRatio > opts.maxHotspotGlareRatio) {
    return {
      isAcceptable: false,
      errorCode: 'OPTICAL_GLARE_DETECTED',
      errorMessage: 'Reflejo de luz detectado sobre el documento. Tome la fotografía sin flash o utilice iluminación indirecta.',
      width,
      height,
      averageLuminance,
      centralGlareRatio,
      maxHotspotGlareRatio,
      elapsedMs,
    }
  }

  // B. Subexposición Severa (Penumbra / Oscuridad)
  if (averageLuminance < opts.minLuminance) {
    return {
      isAcceptable: false,
      errorCode: 'OPTICAL_UNDEREXPOSURE',
      errorMessage: 'La imagen es demasiado oscura para leer el texto médico. Por favor utilice mejor iluminación.',
      width,
      height,
      averageLuminance,
      centralGlareRatio,
      maxHotspotGlareRatio,
      elapsedMs,
    }
  }

  // C. Sobreexposición Extrema
  if (averageLuminance > opts.maxLuminance) {
    return {
      isAcceptable: false,
      errorCode: 'OPTICAL_OVEREXPOSURE',
      errorMessage: 'La imagen está completamente sobreexpuesta. Evite la luz directa del sol sobre el documento.',
      width,
      height,
      averageLuminance,
      centralGlareRatio,
      maxHotspotGlareRatio,
      elapsedMs,
    }
  }

  return {
    isAcceptable: true,
    width,
    height,
    averageLuminance,
    centralGlareRatio,
    maxHotspotGlareRatio,
    elapsedMs,
  }
}
