import { describe, it, expect } from 'vitest'
import {
  extractExtension,
  resolveMediaMime,
  isVideo,
  isImage,
  isDocument,
  isSupportedMedia,
  resolveFileType,
  validateFileUpload,
  MAX_VIDEO_SIZE_BYTES,
  MAX_IMAGE_SIZE_BYTES,
} from '../mimeSniffer'

describe('mimeSniffer Utility', () => {
  describe('extractExtension', () => {
    it('extracts lowercase extension correctly from standard and complex names', () => {
      expect(extractExtension('video.MP4')).toBe('mp4')
      expect(extractExtension('VID-20231015-WA0001.mp4')).toBe('mp4')
      expect(extractExtension('VID-20231015-WA0002.3gp')).toBe('3gp')
      expect(extractExtension('video.3gpp')).toBe('3gpp')
      expect(extractExtension('clip.MOV')).toBe('mov')
      expect(extractExtension('path/to/file.webm?version=1#frag')).toBe('webm')
      expect(extractExtension('no_extension_file')).toBe('')
      expect(extractExtension('')).toBe('')
    })
  })

  describe('resolveMediaMime & WhatsApp handling', () => {
    it('correctly infers WhatsApp Android video when declared MIME is empty or octet-stream', () => {
      // WhatsApp Android files often have empty or application/octet-stream MIME
      expect(resolveMediaMime('VID-20231015-WA0001.mp4', '')).toBe('video/mp4')
      expect(resolveMediaMime('VID-20231015-WA0001.mp4', 'application/octet-stream')).toBe('video/mp4')
      expect(resolveMediaMime('VID-20231015-WA0002.3gp', '')).toBe('video/3gpp')
      expect(resolveMediaMime('VID-20231015-WA0002.3gp', 'application/octet-stream')).toBe('video/3gpp')
      expect(resolveMediaMime('WhatsApp Video 2026-09-24 at 10.30.00.mp4', '')).toBe('video/mp4')
    })

    it('correctly resolves iOS WhatsApp and camera MOV formats', () => {
      expect(resolveMediaMime('trim.99DF-AB12.MOV', '')).toBe('video/quicktime')
      expect(resolveMediaMime('trim.99DF-AB12.MOV', 'video/quicktime')).toBe('video/quicktime')
      expect(resolveMediaMime('video.mov', 'video/mov')).toBe('video/quicktime')
    })

    it('correctly resolves WebM and Matroska formats', () => {
      expect(resolveMediaMime('recording.webm', '')).toBe('video/webm')
      expect(resolveMediaMime('clip.mkv', '')).toBe('video/x-matroska')
    })

    it('preserves valid declared MIME types for images and documents', () => {
      expect(resolveMediaMime('photo.jpg', 'image/jpeg')).toBe('image/jpeg')
      expect(resolveMediaMime('photo.png', 'image/png')).toBe('image/png')
      expect(resolveMediaMime('report.pdf', 'application/pdf')).toBe('application/pdf')
    })
  })

  describe('Sniffing via binary magic bytes', () => {
    it('sniffs MP4 container magic bytes (ftyp isom)', () => {
      // 00 00 00 20 'f' 't' 'y' 'p' 'i' 's' 'o' 'm'
      const mp4Buffer = new Uint8Array([0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d])
      expect(resolveMediaMime('unknown_file', 'application/octet-stream', mp4Buffer)).toBe('video/mp4')
    })

    it('sniffs 3GP container magic bytes (ftyp 3gp4)', () => {
      // 00 00 00 18 'f' 't' 'y' 'p' '3' 'g' 'p' '4'
      const buffer3gp = new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x33, 0x67, 0x70, 0x34])
      expect(resolveMediaMime('whatsapp_video', '', buffer3gp)).toBe('video/3gpp')
    })

    it('sniffs QuickTime moov magic bytes', () => {
      // 00 00 00 08 'm' 'o' 'o' 'v'
      const moovBuffer = new Uint8Array([0x00, 0x00, 0x00, 0x08, 0x6d, 0x6f, 0x6f, 0x76])
      expect(resolveMediaMime('unknown', 'application/octet-stream', moovBuffer)).toBe('video/quicktime')
    })

    it('sniffs JPEG and PNG magic bytes', () => {
      const jpegBuffer = new Uint8Array([0xff, 0xd8, 0xff, 0xe0])
      expect(resolveMediaMime('file', '', jpegBuffer)).toBe('image/jpeg')

      const pngBuffer = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
      expect(resolveMediaMime('file', '', pngBuffer)).toBe('image/png')
    })
  })

  describe('isVideo, isImage, isDocument, isSupportedMedia', () => {
    it('identifies WhatsApp video files reliably', () => {
      expect(isVideo('VID-20231015-WA0001.mp4')).toBe(true)
      expect(isVideo('VID-20231015-WA0002.3gp')).toBe(true)
      expect(isVideo('VID-20231015-WA0003.3gpp')).toBe(true)
      expect(isVideo('trim.1234.mov')).toBe(true)
      expect(isVideo('camera.m4v')).toBe(true)
      expect(isVideo('webcam.webm')).toBe(true)
      expect(isVideo('file_without_ext', 'video/mp4')).toBe(true)
      expect(isVideo('photo.jpg')).toBe(false)
      expect(isVideo('doc.pdf')).toBe(false)
    })

    it('identifies image files', () => {
      expect(isImage('cat.jpg')).toBe(true)
      expect(isImage('cat.jpeg')).toBe(true)
      expect(isImage('dog.png')).toBe(true)
      expect(isImage('hero.webp')).toBe(true)
      expect(isImage('VID-20231015-WA0001.mp4')).toBe(false)
    })

    it('identifies document files', () => {
      expect(isDocument('report.pdf')).toBe(true)
      expect(isDocument('notes.txt')).toBe(true)
      expect(isDocument('cat.jpg')).toBe(false)
    })

    it('determines supported media for upload', () => {
      expect(isSupportedMedia('VID-20231015-WA0001.mp4')).toBe(true)
      expect(isSupportedMedia('VID-20231015-WA0002.3gp')).toBe(true)
      expect(isSupportedMedia('dog.png')).toBe(true)
      expect(isSupportedMedia('virus.exe')).toBe(false)
      expect(isSupportedMedia('archive.zip')).toBe(false)
    })
  })

  describe('resolveFileType', () => {
    it('maps video formats to "video"', () => {
      expect(resolveFileType('VID-20231015-WA0001.mp4')).toBe('video')
      expect(resolveFileType('video.3gp', 'application/octet-stream')).toBe('video')
      expect(resolveFileType('clip.mov')).toBe('video')
      expect(resolveFileType('feed.webm')).toBe('video')
    })

    it('maps photos to "photo"', () => {
      expect(resolveFileType('luna.jpg')).toBe('photo')
      expect(resolveFileType('luna.png')).toBe('photo')
    })

    it('maps documents to "document" or "other"', () => {
      expect(resolveFileType('clinica.pdf', 'application/pdf', 'document')).toBe('document')
      expect(resolveFileType('clinica.pdf', 'application/pdf')).toBe('other')
    })
  })

  describe('validateFileUpload', () => {
    it('accepts valid WhatsApp MP4 and 3GP videos under 100MB', () => {
      const validMp4 = validateFileUpload('VID-20231015-WA0001.mp4', 25 * 1024 * 1024, '')
      expect(validMp4.valid).toBe(true)
      expect(validMp4.resolvedMime).toBe('video/mp4')
      expect(validMp4.fileType).toBe('video')

      const valid3gp = validateFileUpload('VID-20231015-WA0002.3gp', 5 * 1024 * 1024, 'application/octet-stream')
      expect(valid3gp.valid).toBe(true)
      expect(valid3gp.resolvedMime).toBe('video/3gpp')
      expect(valid3gp.fileType).toBe('video')
    })

    it('rejects videos larger than MAX_VIDEO_SIZE_BYTES (200MB)', () => {
      const oversized = validateFileUpload('large_video.mp4', MAX_VIDEO_SIZE_BYTES + 1024, 'video/mp4')
      expect(oversized.valid).toBe(false)
      expect(oversized.error).toMatch(/tamaño máximo permitido \(200MB\)/i)
    })

    it('rejects images larger than MAX_IMAGE_SIZE_BYTES (15MB)', () => {
      const oversized = validateFileUpload('huge_photo.jpg', MAX_IMAGE_SIZE_BYTES + 1024, 'image/jpeg')
      expect(oversized.valid).toBe(false)
      expect(oversized.error).toMatch(/tamaño máximo permitido \(15MB\)/i)
    })

    it('rejects unsupported file extensions or mime types', () => {
      const exe = validateFileUpload('malware.exe', 1024, 'application/x-msdownload')
      expect(exe.valid).toBe(false)
      expect(exe.error).toMatch(/no soportado/i)
    })
  })
})
