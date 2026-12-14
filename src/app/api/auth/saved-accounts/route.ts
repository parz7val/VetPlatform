import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { checkRateLimit } from '@/lib/redis'
import { getClientIp } from '@/lib/ip'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req)
    const rateCheck = await checkRateLimit({
      ip,
      email: `saved_accounts:${ip}`,
      maxRequests: 10,
      windowSeconds: 60,
    })

    if (rateCheck.blocked) {
      return NextResponse.json({ accounts: [] }, { status: 429 })
    }

    // Require an authenticated session and restrict lookup to the caller's own email
    // so unauthenticated/external actors cannot enumerate users or roles.
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user?.email) {
      return NextResponse.json({ accounts: [] }, { status: 401 })
    }

    const body = await req.json().catch(() => ({}))
    const emails: unknown = body.emails

    if (!Array.isArray(emails) || emails.length === 0) {
      return NextResponse.json({ accounts: [] })
    }

    const ownEmail = user.email.trim().toLowerCase()
    const cleanEmails = emails
      .filter((e): e is string => typeof e === 'string' && e.trim().toLowerCase() === ownEmail)
      .slice(0, 1)
      .map(() => ownEmail)

    if (cleanEmails.length === 0) {
      return NextResponse.json({ accounts: [] })
    }

    const admin = createAdminClient()
    const { data: profiles, error } = await admin
      .from('profiles')
      .select('email, full_name, role, avatar_url')
      .in('email', cleanEmails)
      .abortSignal(AbortSignal.timeout(2500))

    if (error) {
      const isNet = error.message?.includes('fetch failed') || error.message?.includes('ECONNREFUSED')
      if (isNet) {
        console.warn('[saved-accounts] Supabase no disponible temporalmente (fail-open activo)')
      } else {
        console.warn('[saved-accounts] No se pudieron obtener perfiles de Supabase:', error.message)
      }
      return NextResponse.json({ accounts: [] })
    }

    const accounts = (profiles ?? []).map(p => ({
      email: p.email?.toLowerCase() ?? '',
      full_name: p.full_name ?? '',
      role: p.role ?? 'pet_owner',
      avatar_url: p.avatar_url ?? '',
    }))

    return NextResponse.json({ accounts })
  } catch (err: unknown) {
    const isNetErr = err instanceof Error && (
      err.message.includes('fetch failed') ||
      err.name === 'TimeoutError' ||
      err.name === 'AbortError' ||
      (err as { code?: string }).code === 'ENOTFOUND' ||
      (err as { cause?: { code?: string } })?.cause?.code === 'ECONNREFUSED'
    )
    if (isNetErr) {
      console.warn('[saved-accounts] Servicio de autenticación sin conexión de red temporalmente (fail-open)')
    } else {
      console.error('[saved-accounts] Unexpected error:', err)
    }
    return NextResponse.json({ accounts: [] })
  }
}
