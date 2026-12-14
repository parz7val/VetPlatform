import crypto from 'node:crypto'

/**
 * Constant-time bearer check for cron endpoints using the dedicated CRON_SECRET.
 */
export function isValidCronBearer(authHeader: string | null, secret: string | undefined): boolean {
  if (!authHeader || !secret) return false
  const expected = `Bearer ${secret}`
  const a = Buffer.from(authHeader)
  const b = Buffer.from(expected)
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}
