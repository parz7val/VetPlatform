import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { PATCH, DELETE } from '../route'
import * as supabaseServerModule from '@/lib/supabase/server'
import * as supabaseAdminModule from '@/lib/supabase/admin'

describe('/api/owner/notifications — Validation & Anti-BOLA (SEC-31, SEC-32, SEC-33)', () => {
  const validUuid = '11111111-1111-4111-8111-111111111111'

  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(supabaseServerModule, 'createClient').mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'auth-u1' } }, error: null }),
      },
    } as any)
  })

  function mockAdminWithUpdateDeleteResult(rowResult: { data: any; error: any }) {
    vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'profiles') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: 'prof-owner-1' }, error: null }),
              }),
            }),
          }
        }
        if (table === 'notifications') {
          return {
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  select: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue(rowResult),
                  }),
                }),
              }),
            }),
            delete: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  select: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue(rowResult),
                  }),
                }),
              }),
            }),
          }
        }
        return {}
      }),
    } as any)
  }

  it('handles JSON null body gracefully with 400 instead of 500 TypeError (SEC-31)', async () => {
    mockAdminWithUpdateDeleteResult({ data: null, error: null })
    const req = new NextRequest('http://localhost/api/owner/notifications', {
      method: 'PATCH',
      body: 'null',
    })
    const res = await PATCH(req)
    expect(res.status).toBe(400)
  })

  it('rejects non-UUID notification ids with 400 on PATCH and DELETE (SEC-33)', async () => {
    mockAdminWithUpdateDeleteResult({ data: null, error: null })
    const patchRes = await PATCH(
      new NextRequest('http://localhost/api/owner/notifications', {
        method: 'PATCH',
        body: JSON.stringify({ id: 'not-a-uuid' }),
      })
    )
    expect(patchRes.status).toBe(400)

    const delRes = await DELETE(
      new NextRequest('http://localhost/api/owner/notifications?id=not-a-uuid', {
        method: 'DELETE',
      })
    )
    expect(delRes.status).toBe(400)
  })

  it('returns 404 when notification does not exist or belongs to another owner (SEC-32)', async () => {
    mockAdminWithUpdateDeleteResult({ data: null, error: null })

    const patchRes = await PATCH(
      new NextRequest('http://localhost/api/owner/notifications', {
        method: 'PATCH',
        body: JSON.stringify({ id: validUuid }),
      })
    )
    expect(patchRes.status).toBe(404)

    const delRes = await DELETE(
      new NextRequest(`http://localhost/api/owner/notifications?id=${validUuid}`, {
        method: 'DELETE',
      })
    )
    expect(delRes.status).toBe(404)
  })
})
