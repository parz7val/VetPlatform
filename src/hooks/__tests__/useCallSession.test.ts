import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fetchWithBackoff } from '../useCallSession'

describe('useCallSession - fetchWithBackoff', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('returns immediately on successful 200 response without retrying', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }))
    global.fetch = fetchSpy

    const res = await fetchWithBackoff('/api/test', { method: 'POST' }, [10, 20])
    expect(res.status).toBe(200)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('does NOT retry on 403 Forbidden client errors', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: 'No disponible' }), { status: 403 }))
    global.fetch = fetchSpy

    const res = await fetchWithBackoff('/api/test', { method: 'POST' }, [10, 20])
    expect(res.status).toBe(403)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('does NOT retry on 400 Bad Request or 404 Not Found client errors', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: 'Not found' }), { status: 404 }))
    global.fetch = fetchSpy

    const res = await fetchWithBackoff('/api/test', { method: 'POST' }, [10, 20])
    expect(res.status).toBe(404)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('retries on 500 Server Error up to the retries limit', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: 'Server error' }), { status: 500 }))
    global.fetch = fetchSpy

    const res = await fetchWithBackoff('/api/test', { method: 'POST' }, [10, 20])
    expect(res.status).toBe(500)
    expect(fetchSpy).toHaveBeenCalledTimes(3) // 1 initial + 2 retries
  })

  it('recovers on 500 error if subsequent attempt succeeds', async () => {
    const fetchSpy = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Temporary' }), { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true }), { status: 200 }))
    global.fetch = fetchSpy

    const res = await fetchWithBackoff('/api/test', { method: 'POST' }, [10, 20])
    expect(res.status).toBe(200)
    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })
})
