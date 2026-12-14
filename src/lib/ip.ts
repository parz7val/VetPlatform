import { NextRequest } from 'next/server'

/**
 * Extrae la IP del cliente de manera segura, evitando spoofing.
 * Prioriza encabezados de CDN/Proxy de confianza y previene la falsificación
 * en la cadena de X-Forwarded-For tomando siempre la última IP inyectada por el proxy.
 */
export function getClientIp(req: NextRequest): string {
  // Si el proxy perimetral (src/proxy.ts) ya resolvió e inyectó la IP, usarla
  const proxyIp = req.headers.get('x-client-ip')
  if (proxyIp) return proxyIp

  // Fallback seguro si la petición evade src/proxy.ts (ej. localhost)
  const forwardedFor = req.headers.get('x-forwarded-for')
  const cfIp = process.env.TRUST_CF_CONNECTING_IP === 'true' ? req.headers.get('cf-connecting-ip') : null
  return cfIp
    ?? req.headers.get('x-real-ip')
    ?? (forwardedFor ? forwardedFor.split(',').pop()?.trim() : null)
    ?? '127.0.0.1'
}
