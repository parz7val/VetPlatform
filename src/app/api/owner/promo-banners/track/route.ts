import { NextRequest, NextResponse } from 'next/server'
import { trackBannerEvent } from '@/services/marketingBanners.service'

// Cooldown window in ms (10 seconds per unique IP + bannerId + action)
const COOLDOWN_MS = 10_000
const recentEvents = new Map<string, number>()

function isDuplicateEvent(ip: string, bannerId: string, action: string): boolean {
  const now = Date.now()
  const key = `${ip}:${bannerId}:${action}`
  const lastTime = recentEvents.get(key)
  if (lastTime && now - lastTime < COOLDOWN_MS) {
    return true
  }
  recentEvents.set(key, now)

  // Prune entries older than 2x cooldown to prevent memory growth
  if (recentEvents.size > 5000) {
    for (const [k, time] of recentEvents.entries()) {
      if (now - time > COOLDOWN_MS * 2) {
        recentEvents.delete(k)
      }
    }
  }
  return false
}

export async function POST(req: NextRequest) {
  try {
    let bannerId: string | undefined
    let action: 'view' | 'click' | undefined

    const contentType = req.headers.get('content-type') || ''
    if (contentType.includes('application/json')) {
      const body = await req.json().catch(() => ({}))
      bannerId = body?.bannerId
      action = body?.action
    } else {
      const text = await req.text()
      try {
        const parsed = JSON.parse(text)
        bannerId = parsed?.bannerId
        action = parsed?.action
      } catch {
        // Malformed body
      }
    }

    if (!bannerId || (action !== 'view' && action !== 'click')) {
      return NextResponse.json({ error: 'Parámetros inválidos' }, { status: 400 })
    }

    const forwardedFor = req.headers.get('x-forwarded-for')
    const clientIp = req.headers.get('cf-connecting-ip')
      ?? req.headers.get('x-real-ip')
      ?? (forwardedFor ? forwardedFor.split(',').pop()?.trim() : null)
      ?? '127.0.0.1'

    // Deduplicate rapid repeat events from the same client
    if (isDuplicateEvent(clientIp, bannerId, action)) {
      return NextResponse.json({ success: true, deduplicated: true })
    }

    const ok = await trackBannerEvent(bannerId, action)
    return NextResponse.json({ success: ok })
  } catch (err: any) {
    console.error('[api/owner/promo-banners/track] Error:', err?.message || err)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}
