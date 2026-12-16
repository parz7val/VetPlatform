import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { inMemoryShield, DEFAULT_GLOBAL_CONFIG, DEFAULT_AUTH_CONFIG } from '@/lib/security/token-bucket'
import { isScannerOrMaliciousRequest } from '@/lib/security/scanner-shield'

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)$).*)'],
}

export async function proxy(request: NextRequest) {
  const url = request.nextUrl
  const path = url.pathname

  // ─── 1. SHUNT PERIMETRAL CONTRA ESCÁNERES Y PATH TRAVERSAL ──────────────────
  if (isScannerOrMaliciousRequest(path)) {
    return new NextResponse('Not Found', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain',
        'X-Robots-Tag': 'noindex, nofollow',
        'X-DDoS-Protection': 'Shunt-Drop',
      },
    })
  }

  // ─── 2. GLOBAL CONCURRENCY GOVERNOR (Anti-Botnet / 5000 req Flood) ─────────
  const acquired = inMemoryShield.tryAcquireConcurrency()
  if (!acquired) {
    return new NextResponse(
      JSON.stringify({
        error: 'Servidor bajo alta demanda. Protección perimetral activa.',
        retryAfter: 1,
      }),
      {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'Retry-After': '1',
          'X-DDoS-Protection': 'Global-Load-Shed',
        },
      }
    )
  }

  try {
  // ─── 3. L1 PER-IP TOKEN BUCKET: CONTROL POR IP INDIVIDUAL ──────────────────
  const forwardedFor = request.headers.get('x-forwarded-for')
  const cfIp = process.env.TRUST_CF_CONNECTING_IP === 'true' ? request.headers.get('cf-connecting-ip') : null
  const clientIp = cfIp
    ?? request.headers.get('x-real-ip')
    ?? (forwardedFor ? forwardedFor.split(',').pop()?.trim() : null)
    ?? '127.0.0.1'

  const isAuthRoute = path.startsWith('/api/auth')
  const isApiRoute = path.startsWith('/api')

  if (isApiRoute) {
    const shieldConfig = isAuthRoute ? DEFAULT_AUTH_CONFIG : DEFAULT_GLOBAL_CONFIG
    const shieldKey = isAuthRoute ? `auth:${clientIp}` : `api:${clientIp}`

    const shieldCheck = inMemoryShield.consume(shieldKey, shieldConfig)

    if (!shieldCheck.allowed) {
      return new NextResponse(
        JSON.stringify({
          error: 'Demasiadas solicitudes. Límite por IP excedido.',
          retryAfter: shieldCheck.retryAfterSeconds,
        }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': String(shieldCheck.retryAfterSeconds || 5),
            'X-RateLimit-Limit': String(shieldConfig.capacity),
            'X-RateLimit-Remaining': '0',
            'X-DDoS-Protection': 'L1-IP-Shield-Active',
          },
        }
      )
    }
  }

  // ─── 4. ENRUTAMIENTO Y SUBDOMINIOS ──────────────────────────────────────────
  const hostname = request.headers.get('host') ?? ''
  const baseDomain = process.env.NEXT_PUBLIC_BASE_DOMAIN ?? 'example.com'
  const isLocalhost =
    hostname.includes('localhost') ||
    hostname.includes('127.0.0.1') ||
    /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(hostname)

  let subdomain = ''
  if (!isLocalhost) {
    if (hostname.endsWith(`.${baseDomain}`)) {
      subdomain = hostname.replace(`.${baseDomain}`, '')
    }
  } else {
    subdomain = request.headers.get('x-subdomain') ?? url.searchParams.get('subdomain') ?? ''
  }

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-subdomain', subdomain)
  requestHeaders.set('x-hostname', hostname)
  requestHeaders.set('x-client-ip', clientIp)

  let supabaseResponse = NextResponse.next({
    request: { headers: requestHeaders },
  })

  // Inyectar cabeceras de Hardening HTTP
  supabaseResponse.headers.set('X-Frame-Options', 'DENY')
  supabaseResponse.headers.set('X-Content-Type-Options', 'nosniff')
  supabaseResponse.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  supabaseResponse.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload')
  supabaseResponse.headers.set('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self)')
  supabaseResponse.headers.set('X-DDoS-Shield', 'VetPlatform-Edge-Shield/2.0')

  // Helper para borrar cookies sb-* si el token de refresco no es válido o expiró
  const clearAuthCookies = (res: NextResponse) => {
    request.cookies.getAll()
      .filter(c => c.name.startsWith('sb-'))
      .forEach(c => res.cookies.delete(c.name))
  }

  // Rutas públicas que no requieren validar sesión de Supabase en el proxy
  const publicPaths = [
    '/auth/login', '/auth/register', '/auth/invite', '/auth/register-vet',
    '/auth/verify-email', '/auth/callback',
    '/api/invite/validate', '/api/auth/validate-invite',
    '/api/auth/accept-invite', '/webhook/', '/api/webhooks/',
    '/api/auth/register', '/api/auth/register-vet', '/api/auth/verify-otp', '/api/auth/resend-otp',
    '/api/monitoring/health',
  ]

  const hasAuthCookie = request.cookies.getAll().some(c => c.name.startsWith('sb-'))
  if (!hasAuthCookie && publicPaths.some(p => path.startsWith(p))) {
    return supabaseResponse
  }

  // ─── 5. AUTENTICACIÓN SUPABASE SSR ──────────────────────────────────────────
  const supabase = createServerClient(
    process.env.SUPABASE_INTERNAL_URL || process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request: { headers: requestHeaders } })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  let user = null
  try {
    const { data, error } = await supabase.auth.getUser()
    if (error) {
      const isTokenError = ('code' in error && error.code === 'refresh_token_not_found')
        || error.message?.includes('Refresh Token')
        || error.message?.includes('refresh_token')
      if (isTokenError) {
        clearAuthCookies(supabaseResponse)
        if (!publicPaths.some(p => path.startsWith(p))) {
          const loginUrl = new URL('/auth/login', request.url)
          if (!path.startsWith('/auth')) loginUrl.searchParams.set('next', path)
          const redirectRes = NextResponse.redirect(loginUrl)
          clearAuthCookies(redirectRes)
          return redirectRes
        }
      }
    } else {
      user = data.user
    }
  } catch {
    clearAuthCookies(supabaseResponse)
  }

  if (publicPaths.some(p => path.startsWith(p))) {
    return supabaseResponse
  }

  // Sin subdominio = dominio principal (example.com)
  if (subdomain === '') {
    const protectedPaths = ['/owner', '/vet', '/admin', '/directorio']
    if (protectedPaths.some(p => path.startsWith(p)) && !user) {
      const loginUrl = new URL('/auth/login', request.url)
      loginUrl.searchParams.set('next', path)
      const redirectRes = NextResponse.redirect(loginUrl)
      clearAuthCookies(redirectRes)
      return redirectRes
    }

    // Guard de onboarding para veterinarios
    if (user && path.startsWith('/vet')) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('onboarding_completed, review_status, role')
        .eq('user_id', user.id)
        .maybeSingle()

      if (profile?.role === 'veterinarian' && profile?.onboarding_completed === false) {
        const isDashboardOrProfile = path === '/vet/dashboard' || path.startsWith('/vet/profile')
        if (!isDashboardOrProfile) {
          return NextResponse.redirect(new URL('/auth/register-vet', request.url))
        }
      }
    }

    return supabaseResponse
  }

  // Redirigir a login si no autenticado (subdominios)
  if (!user) {
    const loginUrl = new URL('/auth/login', request.url)
    if (!path.startsWith('/auth')) {
      loginUrl.searchParams.set('next', path)
    }
    const redirectRes = NextResponse.redirect(loginUrl)
    clearAuthCookies(redirectRes)
    return redirectRes
  }

  return supabaseResponse
  } finally {
    inMemoryShield.releaseConcurrency()
  }
}

export default proxy
