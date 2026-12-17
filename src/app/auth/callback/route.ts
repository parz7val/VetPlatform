import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'
import { ensureProfile } from '@/lib/ensure-profile'
import { isSafeInternalPath } from '@/lib/security/url-safety'

export async function GET(req: NextRequest) {
  const { searchParams, origin } = req.nextUrl
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/owner/dashboard'

  // Validate next is a safe relative path
  const safeDest = isSafeInternalPath(next) ? next : '/owner/dashboard'

  if (code) {
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll:  () => cookieStore.getAll(),
          setAll: (list) => list.forEach(({ name, value, options }) => cookieStore.set(name, value, options)),
        },
      }
    )
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      // Ensure profile row exists securely — sanitizes roles and prevents privilege escalation
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        await ensureProfile(user)
      }
      return NextResponse.redirect(`${origin}${safeDest}`)
    }
  }

  return NextResponse.redirect(`${origin}/auth/login?error=verification`)
}
