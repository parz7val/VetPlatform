// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { downloadBatchAsZip } from '../batchDownloader'

describe('batchDownloader utility', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    window.URL.createObjectURL = vi.fn(() => 'blob:mock-url')
    window.URL.revokeObjectURL = vi.fn()
  })

  it('throws error when no items with url are provided', async () => {
    await expect(
      downloadBatchAsZip({
        items: [],
      })
    ).rejects.toThrow('No hay fotos o archivos válidos para descargar.')
  })

  it('fetches items with concurrency control, builds zip, and triggers download', async () => {
    // Mock fetch for image blobs
    global.fetch = vi.fn().mockImplementation(() => {
      return Promise.resolve({
        ok: true,
        blob: () =>
          Promise.resolve(
            new Blob(['mock-image-content'], { type: 'image/jpeg' })
          ),
      })
    })

    const progressSpy = vi.fn()

    const blob = await downloadBatchAsZip({
      items: [
        { id: '1', url: 'https://example.com/img1.jpg', title: 'Vacuna 1' },
        { id: '2', url: 'https://example.com/img2.jpg', title: 'Vacuna 2' },
      ],
      zipFilename: 'test_album',
      concurrency: 2,
      onProgress: progressSpy,
    })

    expect(blob).toBeInstanceOf(Blob)
    expect(global.fetch).toHaveBeenCalledTimes(2)
    expect(progressSpy).toHaveBeenCalled()
    expect(window.URL.createObjectURL).toHaveBeenCalled()
    expect(window.URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-url')
  })

  it('handles name collisions gracefully in zip generation', async () => {
    global.fetch = vi.fn().mockImplementation(() =>
      Promise.resolve({
        ok: true,
        blob: () =>
          Promise.resolve(
            new Blob(['duplicate-photo-data'], { type: 'image/jpeg' })
          ),
      })
    )

    const blob = await downloadBatchAsZip({
      items: [
        { id: '1', url: 'https://example.com/a.jpg', title: 'MismaFoto' },
        { id: '2', url: 'https://example.com/b.jpg', title: 'MismaFoto' },
        { id: '3', url: 'https://example.com/c.jpg', title: 'MismaFoto' },
      ],
      zipFilename: 'collisions_test',
    })

    expect(blob).toBeInstanceOf(Blob)
    expect(global.fetch).toHaveBeenCalledTimes(3)
  })
})
