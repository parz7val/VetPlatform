import { headers } from 'next/headers'
import { checkRateLimit } from '@/lib/redis'

/**
 * Rate limit utility for Server Actions
 * Applies L2 Rate Limiting (by IP and action name)
 */
export async function checkActionRateLimit(
  actionName: string,
  maxRequests: number = 10,
  windowSeconds: number = 60
): Promise<boolean> {
  try {
    const h = await headers()
    const proxyIp = h.get('x-client-ip')
    const forwardedFor = h.get('x-forwarded-for')
    const ip = proxyIp ?? h.get('cf-connecting-ip') ?? h.get('x-real-ip') ?? (forwardedFor ? forwardedFor.split(',').pop()?.trim() : null) ?? '127.0.0.1'

    const rateCheck = await checkRateLimit({
      ip,
      email: `action:${actionName}`, // Using email param as a composite key discriminator
      maxRequests,
      windowSeconds,
    })

    return !rateCheck.blocked
  } catch (err) {
    console.error(`[checkActionRateLimit] Error in ${actionName}:`, err)
    return true // Fail-open
  }
}
