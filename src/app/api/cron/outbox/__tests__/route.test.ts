import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import * as outboxService from '@/services/outbox/outbox.service'

describe('Cron Outbox Route', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    process.env.CRON_SECRET = 'test_cron_secret_777'
  })

  it('rechaza llamadas sin header de autorización con 401', async () => {
    const { GET } = await import('../route')
    const req = new NextRequest('http://localhost:3000/api/cron/outbox')
    const res = await GET(req)

    expect(res.status).toBe(401)
    const json = await res.json()
    expect(json.error).toBe('No autorizado')
  })

  it('rechaza llamadas con token bearer inválido con 401', async () => {
    const { POST } = await import('../route')
    const req = new NextRequest('http://localhost:3000/api/cron/outbox', {
      method: 'POST',
      headers: { authorization: 'Bearer invalid_secret' },
    })
    const res = await POST(req)

    expect(res.status).toBe(401)
  })

  it('ejecuta processOutboxEvents correctamente con autorización válida', async () => {
    const processSpy = vi.spyOn(outboxService, 'processOutboxEvents').mockResolvedValue({
      total: 3,
      succeeded: 3,
      failed: 0,
      results: [],
    })

    const { GET } = await import('../route')
    const req = new NextRequest('http://localhost:3000/api/cron/outbox?limit=15', {
      headers: { authorization: 'Bearer test_cron_secret_777' },
    })
    const res = await GET(req)

    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.ok).toBe(true)
    expect(processSpy).toHaveBeenCalledWith({ limit: 15 })
    expect(json.summary.total).toBe(3)
  })
})
