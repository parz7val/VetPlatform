import { describe, it, expect } from 'vitest'
import jpeg from 'jpeg-js'
import { analyzeOpticalQuality } from '@/lib/optical-quality-detector'

describe('DIAG optical', () => {
  it('reports buffer shape', () => {
    const validMockJpeg = jpeg.encode({ data: Buffer.alloc(1200 * 900 * 4, 200), width: 1200, height: 900 }, 80).data
    const b: any = validMockJpeg
    console.log('DIAG_IS_BUFFER', Buffer.isBuffer(b))
    console.log('DIAG_LEN', b.length)
    console.log('DIAG_BYTEOFFSET', b.byteOffset)
    console.log('DIAG_ARRBYTELEN', b.buffer?.byteLength)
    console.log('DIAG_HEAD', Array.from(b.slice(0, 4)))
    console.log('DIAG_ARRHEAD', Array.from(new Uint8Array(b.buffer).slice(0, 4)))

    const fromArr = Buffer.from(b.buffer)
    console.log('DIAG_FROMARR_LEN', fromArr.length)
    console.log('DIAG_FROMARR_HEAD', Array.from(fromArr.slice(0, 4)))
    try {
      const r = analyzeOpticalQuality(fromArr, 'image/jpeg')
      console.log('DIAG_RESULT', JSON.stringify(r))
    } catch (e: any) {
      console.log('DIAG_THROWN', e?.message)
    }
    expect(true).toBe(true)
  })
})
