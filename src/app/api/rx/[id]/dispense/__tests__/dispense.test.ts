import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '../route'
import * as redisModule from '@/lib/redis'

let mockPrescription: any = { id: 'rx-123', created_at: '2026-09-01T00:00:00Z', medications: [{ name: 'Amoxicilina' }] }
let mockScans: any[] = []

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn().mockImplementation(() => ({
    from: vi.fn().mockImplementation((table: string) => {
      if (table === 'prescriptions') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockImplementation(() => Promise.resolve({ data: mockPrescription, error: null })),
        }
      }
      if (table === 'prescription_scans') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockImplementation(() => Promise.resolve({ data: mockScans, error: null })),
          insert: vi.fn().mockImplementation(() => Promise.resolve({ error: null })),
          update: vi.fn().mockReturnValue({ eq: vi.fn().mockImplementation(() => Promise.resolve({ error: null })) }),
        }
      }
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
      }
    }),
  })),
}))

vi.mock('@/lib/redis', () => ({
  checkRateLimit: vi.fn().mockResolvedValue({ blocked: false }),
}))

describe('POST /api/rx/[id]/dispense Security & Rate Limiting', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockPrescription = { id: 'rx-123', created_at: new Date().toISOString(), medications: [{ name: 'Amoxicilina' }] }
    mockScans = []
  })

  it('dispenses successfully when prescription is active and unconsumed', async () => {
    const req = new NextRequest('http://localhost:3000/api/rx/rx-123/dispense', { method: 'POST' })
    const res = await POST(req, { params: Promise.resolve({ id: 'rx-123' }) })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.success).toBe(true)
  })

  it('rejects dispensing with 409 if prescription was already dispensed', async () => {
    mockScans = [{ id: 'scan-1', dispensed: true, dispensed_at: '2026-09-01T10:00:00Z' }]
    const req = new NextRequest('http://localhost:3000/api/rx/rx-123/dispense', { method: 'POST' })
    const res = await POST(req, { params: Promise.resolve({ id: 'rx-123' }) })
    expect(res.status).toBe(409)
    const data = await res.json()
    expect(data.error).toMatch(/ya fue dispensada/i)
  })

  it('rejects dispensing with 410 if prescription has expired', async () => {
    mockPrescription = {
      id: 'rx-123',
      created_at: '2025-01-01T00:00:00Z',
      medications: [{ name: 'Amoxicilina', duration: '5 días' }],
    }
    const req = new NextRequest('http://localhost:3000/api/rx/rx-123/dispense', { method: 'POST' })
    const res = await POST(req, { params: Promise.resolve({ id: 'rx-123' }) })
    expect(res.status).toBe(410)
    const data = await res.json()
    expect(data.error).toMatch(/ha vencido/i)
  })

  it('blocks brute-force with 429 when rate limit is exceeded', async () => {
    vi.spyOn(redisModule, 'checkRateLimit').mockResolvedValueOnce({ blocked: true, remaining: 0 })
    const req = new NextRequest('http://localhost:3000/api/rx/rx-123/dispense', { method: 'POST' })
    const res = await POST(req, { params: Promise.resolve({ id: 'rx-123' }) })
    expect(res.status).toBe(429)
    const data = await res.json()
    expect(data.error).toMatch(/Demasiadas solicitudes/i)
  })
})
