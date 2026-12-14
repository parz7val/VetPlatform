import crypto from 'crypto'

const getSecret = (): string => {
  const secret = process.env.OTP_SECRET
  if (!secret) {
    throw new Error(
      '[otp] La variable de entorno OTP_SECRET no está definida. ' +
      'Defínela en .env.local (desarrollo) o en los secretos del servidor (producción).'
    )
  }
  return secret
}
const EXPIRY_MS = 15 * 60 * 1000

export function generateCode(): string {
  const bytes = crypto.randomBytes(3)
  const num = ((bytes[0] << 16) | (bytes[1] << 8) | bytes[2]) % 900000 + 100000
  return String(num)
}

function sign(data: string): string {
  return crypto.createHmac('sha256', getSecret()).update(data).digest('hex')
}

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

export function createOtpToken(userId: string, email: string, name: string, code: string, attemptId?: string): string {
  const exp = Date.now() + EXPIRY_MS
  const hash = sign(`${code}:${email}:${exp}`)
  const payload = JSON.stringify({ userId, email, name, hash, exp, attemptId })
  const b64 = Buffer.from(payload).toString('base64url')
  return `${b64}.${sign(b64)}`
}

export function verifyOtpToken(
  token: string,
  enteredCode: string,
  attemptId?: string
): { userId: string; email: string; attemptId?: string } | null {
  try {
    const dot = token.lastIndexOf('.')
    if (dot === -1) return null
    const b64 = token.slice(0, dot)
    const sig = token.slice(dot + 1)
    if (!safeCompare(sign(b64), sig)) return null
    const parsed = JSON.parse(Buffer.from(b64, 'base64url').toString())
    const { userId, email, hash, exp } = parsed
    const tokenAttemptId = parsed.attemptId
    if (Date.now() > exp) return null
    if (!safeCompare(sign(`${enteredCode}:${email}:${exp}`), hash)) return null
    
    if (attemptId && attemptId !== tokenAttemptId) return null

    return { userId, email, attemptId: tokenAttemptId }
  } catch {
    return null
  }
}

// Decodes token without checking expiry or code — for resend flow
export function decodeOtpToken(token: string): { userId: string; email: string; name: string; attemptId?: string } | null {
  try {
    const dot = token.lastIndexOf('.')
    if (dot === -1) return null
    const b64 = token.slice(0, dot)
    const sig = token.slice(dot + 1)
    if (!safeCompare(sign(b64), sig)) return null
    const { userId, email, name, attemptId } = JSON.parse(Buffer.from(b64, 'base64url').toString())
    if (!userId || !email) return null
    return { userId, email, name: name ?? '', attemptId }
  } catch {
    return null
  }
}
