import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import crypto from 'crypto'
import { redis } from '@/lib/redis'
import { getRoomNameFor } from '@/lib/video-provider'
import { TERMINAL_APPOINTMENT_STATUSES } from '@/types'

// ── JWT Helpers ──────────────────────────────────────────────────────────────

function base64UrlEncode(input: string | Buffer): string {
  const buf = typeof input === 'string' ? Buffer.from(input) : input
  return buf.toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
}

/** Sign a JWT using HS256 (symmetric secret — used for Jitsi Local) */
function signJwtHS256(payload: Record<string, unknown>, secret: string): string {
  const header  = { alg: 'HS256', typ: 'JWT' }
  const enc     = (o: unknown) => base64UrlEncode(JSON.stringify(o))
  const data    = `${enc(header)}.${enc(payload)}`
  const sig     = crypto.createHmac('sha256', secret).update(data).digest()
  return `${data}.${base64UrlEncode(sig)}`
}

/** Sign a JWT using RS256 (RSA private key — required for JaaS / 8x8.vc) */
function signJwtRS256(
  payload: Record<string, unknown>,
  privateKeyPem: string,
  kid: string
): string {
  const header  = { alg: 'RS256', kid, typ: 'JWT' }
  const enc     = (o: unknown) => base64UrlEncode(JSON.stringify(o))
  const data    = `${enc(header)}.${enc(payload)}`
  const signer  = crypto.createSign('RSA-SHA256')
  signer.update(data)
  const sig     = signer.sign(privateKeyPem)
  return `${data}.${base64UrlEncode(sig)}`
}

/**
 * Resolve the RSA private key from environment variables for JaaS 8x8 Cloud.
 */
function resolvePrivateKeyPem(customKeyEnvName?: string): string | null {
  const envNames = [
    customKeyEnvName,
    'JITSI_JAAS_PRIVATE_KEY_BASE64',
    'JITSI_PRIVATE_KEY_BASE64',
    'JITSI_APP_SECRET',
  ].filter(Boolean) as string[]

  for (const envName of envNames) {
    const val = process.env[envName]
    if (!val) continue

    if (val.includes('BEGIN')) return val
    try {
      const decoded = Buffer.from(val, 'base64').toString('utf8')
      if (decoded.includes('BEGIN')) return decoded
    } catch {
      // Continue to next env candidate
    }
  }

  return null
}

// ── Route Handler ────────────────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const appointmentId = searchParams.get('appointmentId')
    const tierParam = (searchParams.get('tier') || '').toLowerCase().trim()
    const requestedTier = tierParam

    if (!appointmentId) {
      return NextResponse.json(
        { error: 'Falta el parámetro appointmentId' },
        { status: 400 }
      )
    }

    // ── Auth ─────────────────────────────────────────────────────────────────
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const admin = createAdminClient()

    const { data: profile } = await admin
      .from('profiles')
      .select('id, role, full_name')
      .eq('user_id', user.id)
      .single()

    if (!profile) {
      return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })
    }

    const { data: appt } = await admin
      .from('appointments')
      .select('id, owner_id, vet_id, status, is_virtual, modality, appointment_type')
      .eq('id', appointmentId)
      .single()

    if (!appt) {
      return NextResponse.json({ error: 'Cita no encontrada' }, { status: 404 })
    }

    const isVirtual = Boolean(
      appt.is_virtual ||
      appt.modality === 'videollamada' ||
      appt.appointment_type === 'inmediata' ||
      appt.appointment_type === 'immediate'
    )
    if (!isVirtual) {
      return NextResponse.json(
        { error: 'Esta cita es presencial y no requiere videollamada' },
        { status: 400 }
      )
    }

    if (TERMINAL_APPOINTMENT_STATUSES.includes(appt.status)) {
      const statusLabels: Record<string, string> = {
        cancelled: 'cancelada',
        expired: 'expirada',
        completed: 'finalizada',
      }
      return NextResponse.json(
        { error: `No se puede acceder a la sala de una cita ${statusLabels[appt.status] || appt.status}` },
        { status: 400 }
      )
    }

    const isOwner = appt.owner_id === profile.id || appt.owner_id === user.id
    const isVet   = appt.vet_id   === profile.id || appt.vet_id   === user.id
    if (!isOwner && !isVet) {
      return NextResponse.json(
        { error: 'Sin permisos para esta cita' },
        { status: 403 }
      )
    }

    // ── Provider settings ────────────────────────────────────────────────────
    const { data: settings } = await admin
      .from('video_provider_settings')
      .select('provider, jitsi_server_url, turn_server_url')
      .limit(1)
      .maybeSingle()

    const turnSecret = process.env.TURN_SECRET
    const hostIp     = process.env.VPS_HOST || process.env.DOCKER_HOST_ADDRESS
    const turnUrl    = settings?.turn_server_url || process.env.TURN_SERVER_URL || (hostIp ? `turn:${hostIp}:3478?transport=tcp,turn:${hostIp}:3478` : undefined)

    // Proveedor por defecto: WebRTC nativo (cero iframes de terceros)
    const provider = settings?.provider || 'webrtc'

    // ── WebRTC branch ────────────────────────────────────────────────────────
    if (provider === 'webrtc') {
      const ttl = 3600
      const iceServers: RTCIceServer[] = [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun.cloudflare.com:3478' },
      ]

      if (turnSecret && turnUrl) {
        const unixTime = Math.floor(Date.now() / 1000) + ttl
        const username = `${unixTime}:${profile.id}`
        const hmac     = crypto.createHmac('sha1', turnSecret)
        hmac.update(username)
        const credential = hmac.digest('base64')

        const turnUrls = turnUrl.split(',').map((u: string) => u.trim())
        for (const url of turnUrls) {
          iceServers.push({ urls: url, username, credential })
        }
      }

      return NextResponse.json({ provider: 'webrtc', iceServers, ttl })
    }

    // ── PROVEEDOR DE VIDEO UNIFICADO (SaaS Standard) ──────────────────────────
    let agreedTier: string | null = null
    try {
      agreedTier = await redis.get(`telemed:appointment_tier:${appointmentId}`)
    } catch (err) {
      console.error('[token/route] Redis get appointment_tier error:', err)
    }

    const configuredProvider = (process.env.VIDEO_PROVIDER || (process.env.JITSI_JAAS_APP_ID ? 'jaas' : 'self_hosted')).toLowerCase().trim()
    const isExplicitFast = requestedTier === 'fast' || requestedTier === 'cloud' || ((searchParams.get('forceCloud') === 'true') && (profile.role === 'superadmin' || isVet))
    const isExplicitLow = requestedTier === 'low' || requestedTier === 'local' || requestedTier === 'local_jitsi'

    const effectiveProvider = isExplicitFast
      ? 'jaas'
      : isExplicitLow
        ? 'self_hosted'
        : (agreedTier === 'local' ? 'self_hosted' : (agreedTier === 'jaas_fallback' || agreedTier === 'jaas' ? 'jaas' : configuredProvider))

    // JaaS 8x8 Cloud credentials
    const jaasAppId = process.env.JITSI_JAAS_APP_ID || ''
    const jaasKeyId = process.env.JITSI_JAAS_KEY_ID || ''
    const jaasPrivateKeyPem = resolvePrivateKeyPem()
    const hasJaas = Boolean(jaasAppId && jaasKeyId && jaasPrivateKeyPem)

    // Self-Hosted Jitsi credentials
    const selfHostedUrl = process.env.JITSI_SELF_HOSTED_URL || process.env.JITSI_LOCAL_SERVER_URL || settings?.jitsi_server_url || 'https://meet.example.com'
    const selfHostedAppId = process.env.JITSI_SELF_HOSTED_APP_ID || process.env.JITSI_LOCAL_APP_ID || 'vetplatform_local'
    const selfHostedSecret = process.env.JITSI_SELF_HOSTED_SECRET || process.env.JITSI_LOCAL_APP_SECRET || ''
    const hasSelfHosted = Boolean(selfHostedSecret)

    const roomSlug = getRoomNameFor(appointmentId)
    const isModerator = isVet
    const now = Math.floor(Date.now() / 1000)

    const userRoleName = isVet 
    ? (profile.full_name ? `Dr/a. ${profile.full_name}` : 'Dr. Veterinario')
    : (profile.full_name ? `${profile.full_name} (Tutor)` : 'Tutor')

    let jitsiServerUrl = ''
    let roomName = ''
    let jwt = ''
    let tier: 'local' | 'jaas_fallback' = 'jaas_fallback'
    let routingReason = ''

    if (effectiveProvider === 'jaas' && hasJaas) {
      // ── MODO 1: JITSI AS A SERVICE (8x8 CLOUD) ──────────────────────────────
      tier = 'jaas_fallback'
      jitsiServerUrl = 'https://8x8.vc'
      roomName = `${jaasAppId}/${roomSlug}`
      routingReason = 'Servidor Rápido (JaaS 8x8 Cloud)'

      const payload = {
        iss: 'chat',
        aud: 'jitsi',
        sub: jaasAppId,
        room: roomSlug,
        iat: now,
        nbf: now - 10,
        exp: now + 7200,
        context: {
          features: {
            livestreaming: 'false',
            'outbound-call': 'false',
            'sip-outbound-call': 'false',
            transcription: 'false',
            recording: 'true',
          },
          user: {
            id: profile.id,
            name: userRoleName,
            avatar: '',
            email: user.email || '',
            moderator: isModerator,
          },
        },
      }
      jwt = signJwtRS256(payload, jaasPrivateKeyPem!, jaasKeyId)

    } else if (effectiveProvider === 'self_hosted' && hasSelfHosted) {
      // ── MODO 2: JITSI SELF-HOSTED (ON-PREMISE) ─────────────────────────────
      tier = 'local'
      jitsiServerUrl = selfHostedUrl
      roomName = roomSlug
      routingReason = 'Servidor Local (On-Premise)'

      const payload = {
        iss: selfHostedAppId,
        sub: selfHostedAppId,
        aud: 'jitsi',
        room: roomName,
        exp: now + 7200,
        nbf: now - 10,
        iat: now,
        context: {
          user: {
            id: profile.id,
            name: userRoleName,
            email: user.email || '',
            moderator: isModerator,
          },
        },
      }
      jwt = signJwtHS256(payload, selfHostedSecret)

    } else if (hasJaas) {
      // Fallback a JaaS si self-hosted no está configurado
      tier = 'jaas_fallback'
      jitsiServerUrl = 'https://8x8.vc'
      roomName = `${jaasAppId}/${roomSlug}`
      routingReason = 'Servidor Rápido (JaaS 8x8 Cloud)'

      const payload = {
        iss: 'chat',
        aud: 'jitsi',
        sub: jaasAppId,
        room: roomSlug,
        iat: now,
        nbf: now - 10,
        exp: now + 7200,
        context: {
          features: {
            livestreaming: 'false',
            'outbound-call': 'false',
            'sip-outbound-call': 'false',
            transcription: 'false',
            recording: 'true',
          },
          user: {
            id: profile.id,
            name: userRoleName,
            avatar: '',
            email: user.email || '',
            moderator: isModerator,
          },
        },
      }
      jwt = signJwtRS256(payload, jaasPrivateKeyPem!, jaasKeyId)

    } else {
      console.error('[token/route] ❌ No hay credenciales de videollamada configuradas')
      return NextResponse.json(
        { error: 'El servicio de videoconsultas no está disponible en este momento. Por favor reintenta en unos minutos.' },
        { status: 503 }
      )
    }

    // Persistir el tier acordado para esta cita en Redis para asegurar coherencia entre participantes
    try {
      await redis.set(`telemed:appointment_tier:${appointmentId}`, tier, { ex: 7200 })
    } catch (err) {
      console.error('[token/route] Redis set appointment_tier error:', err)
    }

    // Registrar sala local en el sorted-set para monitor administrativo y webhook Prosody
    if (tier === 'local') {
      const callTtlMs = 3 * 3600 * 1000
      await redis.zadd('telemed:local_rooms', { score: Date.now() + callTtlMs, member: roomSlug }).catch((err) => {
        console.error('[token/route] Redis zadd local_rooms error:', err)
      })
    }

    return NextResponse.json({
      provider: 'jitsi',
      tier,
      tierLabel: tier === 'local' ? 'low' : 'fast',
      serverLabel: tier === 'local' ? 'Servidor Local' : 'Servidor Rápido',
      jitsiServerUrl,
      roomName,
      routingReason,
      jwt,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error interno'
    console.error('[api/video/token] Error:', err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
