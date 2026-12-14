import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import * as redisModule from '@/lib/redis'
import * as supabaseServerModule from '@/lib/supabase/server'
import * as supabaseAdminModule from '@/lib/supabase/admin'

describe('Upload API — Video and WhatsApp format uploads', () => {
  let mockStorageUpload: any
  let mockDbInsert: any

  beforeEach(() => {
    vi.restoreAllMocks()

    mockStorageUpload = vi.fn().mockResolvedValue({
      data: { path: 'owner-profile-123/pet-123/123-test.mp4' },
      error: null,
    })

    mockDbInsert = vi.fn().mockImplementation((payload) => ({
      select: vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({
          data: {
            id: 'file-rec-999',
            ...payload,
          },
          error: null,
        }),
      }),
    }))

    // Auth mock
    vi.spyOn(supabaseServerModule, 'createClient').mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: 'user-123' } },
        }),
      },
    } as any)

    // Admin mock
    vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue({
      from: vi.fn().mockImplementation((table: string) => {
        if (table === 'profiles') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: { id: 'profile-123', role: 'pet_owner' },
                }),
              }),
            }),
          }
        }
        if (table === 'pet_access') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: { pet_id: 'pet-123' } }),
                }),
              }),
            }),
          }
        }
        if (table === 'pets') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'pet-123' } }),
                }),
              }),
            }),
          }
        }
        if (table === 'pet_files') {
          return {
            insert: mockDbInsert,
          }
        }
        return {}
      }),
      storage: {
        from: vi.fn().mockReturnValue({
          upload: mockStorageUpload,
          remove: vi.fn().mockResolvedValue({}),
        }),
      },
    } as any)

    // Rate limit mock: allow
    vi.spyOn(redisModule, 'checkRateLimit').mockResolvedValue({
      blocked: false,
      remaining: 9,
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('accepts WhatsApp Android video with empty MIME type and infers video/mp4 and file_type: video', async () => {
    const formData = new FormData()
    // Simulate Android WhatsApp file with empty MIME
    const videoBlob = new Blob([new Uint8Array([0, 0, 0, 20, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d])], { type: '' })
    formData.append('file', videoBlob, 'VID-20260924-WA0001.mp4')
    formData.append('pet_id', 'pet-123')
    formData.append('file_type', 'photo') // Frontend may default to photo; backend should resolve to video

    const { POST } = await import('@/app/api/files/upload/route')
    const req = new NextRequest('http://localhost:3000/api/files/upload', {
      method: 'POST',
      body: formData,
    })

    const res = await POST(req)
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.file).toBeDefined()
    expect(json.file.file_type).toBe('video')
    expect(json.file.mime_type).toBe('video/mp4')

    // Verify storage received correct content-type header
    expect(mockStorageUpload).toHaveBeenCalledWith(
      expect.stringContaining('VID-20260924-WA0001.mp4'),
      expect.any(Buffer),
      { contentType: 'video/mp4', upsert: false }
    )
  })

  it('accepts WhatsApp 3GP video with application/octet-stream MIME and infers video/3gpp', async () => {
    const formData = new FormData()
    const videoBlob = new Blob([new Uint8Array([0, 0, 0, 18, 0x66, 0x74, 0x79, 0x70, 0x33, 0x67, 0x70, 0x34])], { type: 'application/octet-stream' })
    formData.append('file', videoBlob, 'VID-20260924-WA0002.3gp')
    formData.append('pet_id', 'pet-123')

    const { POST } = await import('@/app/api/files/upload/route')
    const req = new NextRequest('http://localhost:3000/api/files/upload', {
      method: 'POST',
      body: formData,
    })

    const res = await POST(req)
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.file.file_type).toBe('video')
    expect(json.file.mime_type).toBe('video/3gpp')

    expect(mockStorageUpload).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(Buffer),
      { contentType: 'video/3gpp', upsert: false }
    )
  })

  it('accepts iOS QuickTime .MOV video and sets video/quicktime', async () => {
    const formData = new FormData()
    const videoBlob = new Blob([new Uint8Array([0, 0, 0, 8, 0x6d, 0x6f, 0x6f, 0x76])], { type: 'video/quicktime' })
    formData.append('file', videoBlob, 'trim.F36A-12BC.MOV')
    formData.append('pet_id', 'pet-123')

    const { POST } = await import('@/app/api/files/upload/route')
    const req = new NextRequest('http://localhost:3000/api/files/upload', {
      method: 'POST',
      body: formData,
    })

    const res = await POST(req)
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.file.file_type).toBe('video')
    expect(json.file.mime_type).toBe('video/quicktime')
  })

  it('rejects oversized video (>200MB) with HTTP 413', async () => {
    const formData = new FormData()
    const oversizedBlob = new Blob([new Uint8Array(205 * 1024 * 1024)], { type: 'video/mp4' })
    formData.append('file', oversizedBlob, 'huge_recording.mp4')
    formData.append('pet_id', 'pet-123')

    const { POST } = await import('@/app/api/files/upload/route')
    const req = new NextRequest('http://localhost:3000/api/files/upload', {
      method: 'POST',
      body: formData,
    })

    const res = await POST(req)
    expect(res.status).toBe(413)

    const json = await res.json()
    expect(json.error).toMatch(/tamaño máximo/i)
  })

  it('rejects unsupported executable or archive file with HTTP 400', async () => {
    const formData = new FormData()
    const exeBlob = new Blob(['MZ'], { type: 'application/x-msdownload' })
    formData.append('file', exeBlob, 'exploit.exe')
    formData.append('pet_id', 'pet-123')

    const { POST } = await import('@/app/api/files/upload/route')
    const req = new NextRequest('http://localhost:3000/api/files/upload', {
      method: 'POST',
      body: formData,
    })

    const res = await POST(req)
    expect(res.status).toBe(400)

    const json = await res.json()
    expect(json.error).toMatch(/no soportado/i)
  })
})
