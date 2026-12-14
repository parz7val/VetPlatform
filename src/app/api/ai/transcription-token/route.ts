import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redis } from '@/lib/redis'
import {
  DEEPGRAM_GRANT_URL, DEEPGRAM_TOKEN_TTL_SECONDS,
  MAX_TOKEN_GRANTS_PER_APPOINTMENT_PER_HOUR, MAX_TOKEN_GRANTS_PER_APPOINTMENT_PER_DAY,
  DEEPGRAM_GRANT_CACHE_MIN_REMAINING_SECONDS,
} from '@/lib/stt/deepgram-config'
import { TERMINAL_APPOINTMENT_STATUSES } from '@/types'

interface CachedGrant {
  access_token: string
  // Absolute epoch ms — NOT a duration, so remaining lifetime is always
  // computed against the moment of the read, never the moment of the write.
  expires_at: number
}

function grantCacheKey(appointmentId: string, profileId: string): string {
  return `deepgram:grant:${appointmentId}:${profileId}`
}

// Deliberate runtime shape guard for a value that already parsed as valid
// JSON — an old/corrupt cached payload (schema drift, partial write) must be
// treated as an explicit cache miss, not fall through to remainingSeconds
// math and rely on NaN-comparison luck to fail safe.
function isValidCachedGrant(value: unknown): value is CachedGrant {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as CachedGrant).access_token === 'string' &&
    (value as CachedGrant).access_token.length > 0 &&
    Number.isFinite((value as CachedGrant).expires_at)
  )
}

// Missing-table/relation sentinel, shared with the count + insert queries
// below. PostgREST reports a table absent from its schema cache as
// PGRST205, not the underlying Postgres 42P01 (undefined_table) — same
// convention as src/app/api/consultations/[id]/transcript/route.ts. Both are
// checked so the breaker fails open regardless of which layer surfaces it.
function isMissingRelationError(code: string | undefined): boolean {
  return code === '42P01' || code === 'PGRST205'
}

// Mints a short-TTL Deepgram ephemeral token for the caller. The permanent
// DEEPGRAM_API_KEY NEVER reaches the browser — only the ephemeral JWT does,
// via /v1/auth/grant. Authz mirrors /api/video/token: caller must be the
// vet OR the owner of the given appointment.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const appointmentId: string | undefined = body?.appointmentId

    if (!appointmentId) {
      return NextResponse.json({ error: 'Falta el parámetro appointmentId' }, { status: 400 })
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const admin = createAdminClient()

    const { data: profile } = await admin
      .from('profiles')
      .select('id, role')
      .eq('user_id', user.id)
      .single()

    if (!profile) {
      return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })
    }

    const { data: appt } = await admin
      .from('appointments')
      .select('id, owner_id, vet_id, status')
      .eq('id', appointmentId)
      .single()

    if (!appt) {
      return NextResponse.json({ error: 'Cita no encontrada' }, { status: 404 })
    }

    const isOwner = appt.owner_id === profile.id || appt.owner_id === user.id
    const isVet = appt.vet_id === profile.id || appt.vet_id === user.id
    if (!isOwner && !isVet) {
      return NextResponse.json({ error: 'Sin permisos para esta cita' }, { status: 403 })
    }

    // A participant of a terminal-state appointment must not be able to mint
    // unlimited 1h transcription tokens (AppointmentStatus terminal states —
    // see src/types/index.ts). Unlike the transcript flush route's grace
    // window for 'completed' (persisting an already-captured audio tail is
    // legitimate — see isWithinCompletedGrace in
    // src/lib/stt/transcript-buffer.ts), this is an unconditional 403 with
    // no grace: minting a NEW capture session for a finished consult is
    // never legitimate.
    if (TERMINAL_APPOINTMENT_STATUSES.includes(appt.status)) {
      return NextResponse.json({ error: 'La cita ya finalizó; no se puede iniciar la transcripción.' }, { status: 403 })
    }

    // Cost optimization: reuse a still-valid grant across a reconnect storm
    // instead of minting (and counting against the breaker below) a fresh
    // Deepgram token on every reconnect. ANY Redis failure here — down,
    // timed out, garbage JSON — is treated as a plain cache miss and falls
    // through to a normal mint; this is a cost optimization, not a
    // correctness boundary, so it must fail open exactly like the breaker
    // below (see src/lib/redis.ts's fail-open philosophy).
    try {
      const cached = await redis.get(grantCacheKey(appointmentId, profile.id))
      if (cached) {
        const parsed: unknown = JSON.parse(cached)
        if (isValidCachedGrant(parsed)) {
          const remainingSeconds = Math.floor((parsed.expires_at - Date.now()) / 1000)
          if (remainingSeconds > DEEPGRAM_GRANT_CACHE_MIN_REMAINING_SECONDS) {
            // Never hand back the full TTL — the client schedules its own
            // renewal against `expires_in` (see scheduleRenewal() in
            // deepgram-engine.ts), so this MUST be the remaining lifetime, not
            // the token's original duration.
            return NextResponse.json({ access_token: parsed.access_token, expires_in: remainingSeconds })
          }
        } else {
          // Shape validation failed — treat as a cache miss and best-effort
          // evict the bad value so the next request doesn't re-parse it.
          // Best-effort: a failed delete falls through to the outer
          // fail-open catch below like any other Redis hiccup here.
          console.warn('[transcription-token] cached grant failed shape validation, treating as cache miss')
          await redis.del(grantCacheKey(appointmentId, profile.id))
        }
      }
    } catch (err) {
      console.warn('[transcription-token] Redis grant cache read failed, falling through to a fresh mint (fail-open):', err)
    }

    // Spend-ceiling breaker: bound how many 1h tokens a single appointment
    // can mint, so a reconnect loop (buggy client) or deliberate abuse can't
    // mint unbounded Deepgram tokens. This is a COST control, not an authz
    // boundary — any failure here (including the mint log table not
    // existing yet, see supabase/migrations/0007_transcription_token_grants.sql)
    // fails OPEN rather than blocking a legitimate transcription session.
    const hourAgoIso = new Date(Date.now() - 60 * 60 * 1000).toISOString()
    const dayAgoIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

    const [hourCountRes, dayCountRes] = await Promise.all([
      admin.from('transcription_token_grants')
        .select('id', { count: 'exact', head: true })
        .eq('appointment_id', appointmentId)
        .gte('minted_at', hourAgoIso),
      admin.from('transcription_token_grants')
        .select('id', { count: 'exact', head: true })
        .eq('appointment_id', appointmentId)
        .gte('minted_at', dayAgoIso),
    ])

    // Each count is evaluated independently: a failure on one query (e.g. a
    // transient error) must not discard a cap breach the OTHER query already
    // proved. Only the query that actually failed falls back to fail-open;
    // the query that succeeded still enforces its cap.
    function warnCountFailure(scope: 'hour' | 'day', err: NonNullable<typeof hourCountRes.error>) {
      if (isMissingRelationError(err.code)) {
        console.warn('[transcription-token] transcription_token_grants missing — apply supabase/migrations/0007_transcription_token_grants.sql. Skipping the mint-rate breaker.')
      } else {
        // Any other count error also fails open — this is a cost control,
        // not authz, so a flaky count query must never block transcription.
        console.warn(`[transcription-token] mint-rate ${scope} count query failed, failing open:`, err)
      }
    }

    if (hourCountRes.error) {
      warnCountFailure('hour', hourCountRes.error)
    } else if ((hourCountRes.count ?? 0) >= MAX_TOKEN_GRANTS_PER_APPOINTMENT_PER_HOUR) {
      return NextResponse.json(
        { error: 'Se alcanzó el límite de transcripción para esta cita. Inténtalo más tarde.' },
        { status: 429 }
      )
    }

    if (dayCountRes.error) {
      warnCountFailure('day', dayCountRes.error)
    } else if ((dayCountRes.count ?? 0) >= MAX_TOKEN_GRANTS_PER_APPOINTMENT_PER_DAY) {
      return NextResponse.json(
        { error: 'Se alcanzó el límite de transcripción para esta cita. Inténtalo más tarde.' },
        { status: 429 }
      )
    }

    const apiKey = process.env.DEEPGRAM_API_KEY
    if (!apiKey) {
      console.error('[transcription-token] DEEPGRAM_API_KEY not configured')
      return NextResponse.json({ error: 'Transcripción no disponible' }, { status: 503 })
    }

    const grantRes = await fetch(DEEPGRAM_GRANT_URL, {
      method: 'POST',
      headers: {
        Authorization: `Token ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ttl_seconds: DEEPGRAM_TOKEN_TTL_SECONDS }),
    })

    if (!grantRes.ok) {
      const errBody = await grantRes.text().catch(() => '')
      console.error('[transcription-token] Deepgram /auth/grant failed:', grantRes.status, errBody)
      return NextResponse.json({ error: 'No se pudo iniciar la transcripción' }, { status: 502 })
    }

    const grant = await grantRes.json()

    // Populate the cache for the NEXT reconnect — TTL trimmed by the same
    // safety margin used on read, so the Redis key never outlives what a
    // cache hit would consider still-valid. Best-effort: a failed SET must
    // never fail an otherwise-successful mint, worst case the next
    // reconnect just mints again (same fail-open stance as the read above).
    try {
      const expiresInSeconds: number = grant.expires_in ?? DEEPGRAM_TOKEN_TTL_SECONDS
      const cacheTtlSeconds = expiresInSeconds - DEEPGRAM_GRANT_CACHE_MIN_REMAINING_SECONDS
      if (cacheTtlSeconds > 0) {
        const cached: CachedGrant = {
          access_token: grant.access_token,
          expires_at: Date.now() + expiresInSeconds * 1000,
        }
        await redis.set(grantCacheKey(appointmentId, profile.id), JSON.stringify(cached), 'EX', cacheTtlSeconds)
      }
    } catch (err) {
      console.warn('[transcription-token] Redis grant cache write failed (non-fatal):', err)
    }

    // Log the successful mint for the breaker's own future count queries.
    // Best-effort: a failed insert must never fail an otherwise-successful
    // grant — worst case, this one mint is under-counted for the next check.
    const { error: insertError } = await admin
      .from('transcription_token_grants')
      .insert({ appointment_id: appointmentId, profile_id: profile.id })
    if (insertError && !isMissingRelationError(insertError.code)) {
      console.warn('[transcription-token] failed to log token grant (non-fatal):', insertError)
    }

    return NextResponse.json({
      access_token: grant.access_token,
      expires_in: grant.expires_in ?? DEEPGRAM_TOKEN_TTL_SECONDS,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error interno'
    console.error('[api/ai/transcription-token] Error:', err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
