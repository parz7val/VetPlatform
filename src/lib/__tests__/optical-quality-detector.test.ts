import { describe, it, expect } from 'vitest'
import jpeg from 'jpeg-js'
import { PNG } from 'pngjs'
import { analyzeOpticalQuality } from '../optical-quality-detector'

describe('OpticalQualityDetector (Pre-Flight Gate)', () => {
  it('detects specular flash and rejects sample with OPTICAL_GLARE_DETECTED', () => {
    const width = 1000
    const height = 1000
    const png = new PNG({ width, height })
    png.data.fill(120) // Fondo gris uniforme

    // Crear un hotspot blanco puro reflectante en el centro (flash glare)
    for (let y = 400; y < 600; y++) {
      for (let x = 400; x < 600; x++) {
        const idx = (width * y + x) << 2
        png.data[idx] = 255
        png.data[idx + 1] = 255
        png.data[idx + 2] = 255
        png.data[idx + 3] = 255
      }
    }
    const buffer = PNG.sync.write(png)

    const result = analyzeOpticalQuality(buffer, 'image/png')

    expect(result.isAcceptable).toBe(false)
    expect(result.errorCode).toBe('OPTICAL_GLARE_DETECTED')
    expect(result.errorMessage).toContain('Reflejo de luz detectado sobre el documento')
    expect(result.centralGlareRatio).toBeGreaterThan(0.04)
    expect(result.elapsedMs).toBeGreaterThanOrEqual(0)
  })

  it('accepts clean sample with 0 glare', () => {
    const width = 1000
    const height = 1000
    const png = new PNG({ width, height })
    png.data.fill(180) // Luminancia adecuada sin saturación blanca
    const buffer = PNG.sync.write(png)

    const result = analyzeOpticalQuality(buffer, 'image/png')

    expect(result.isAcceptable).toBe(true)
    expect(result.errorCode).toBeUndefined()
    expect(result.centralGlareRatio).toBe(0)
    expect(result.averageLuminance).toBeGreaterThan(40)
    expect(result.averageLuminance).toBeLessThan(252)
  })

  it('rejects low resolution images (< 900px)', () => {
    // Generar buffer simple de 400x300
    const raw = Buffer.alloc(400 * 300 * 4, 180)
    const encoded = jpeg.encode({ data: raw, width: 400, height: 300 }, 80)

    const result = analyzeOpticalQuality(encoded.data, 'image/jpeg')

    expect(result.isAcceptable).toBe(false)
    expect(result.errorCode).toBe('OPTICAL_RESOLUTION_LOW')
  })

  it('bypasses PDF documents without image histogram check', () => {
    const fakePdf = Buffer.from('%PDF-1.4 sample content...')
    const result = analyzeOpticalQuality(fakePdf, 'application/pdf')

    expect(result.isAcceptable).toBe(true)
    expect(result.elapsedMs).toBeLessThan(50)
  })
})
