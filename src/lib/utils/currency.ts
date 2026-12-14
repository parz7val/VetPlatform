/**
 * currency.ts
 * Servicio Puro y Centralizado para Gestión de Moneda de la Plataforma.
 * Soporta configuración desde variables de entorno y cambio dinámico desde el Panel Admin.
 */

export type SupportedCurrency = 'EUR' | 'USD' | 'CLP' | 'BOP' | 'PEN' | 'MXN' | string

const CURRENCY_SYMBOLS: Record<string, string> = {
  EUR: '€',
  USD: '$',
  CLP: 'CLP$',
  PEN: 'S/',
  MXN: 'MX$',
  BOP: 'Bs.',
}

const CURRENCY_LOCALES: Record<string, string> = {
  EUR: 'es-ES',
  USD: 'en-US',
  CLP: 'es-CL',
  PEN: 'es-PE',
  MXN: 'es-MX',
}

/**
 * Obtiene la divisa activa configurada para la plataforma.
 */
export function getPlatformCurrency(): SupportedCurrency {
  const envCurr = (
    process.env.NEXT_PUBLIC_PLATFORM_CURRENCY ||
    process.env.STRIPE_CURRENCY ||
    'EUR'
  ).toUpperCase()
  return envCurr
}

/**
 * Obtiene el símbolo correspondiente a una divisa.
 */
export function getCurrencySymbol(currency?: string): string {
  const code = (currency || getPlatformCurrency()).toUpperCase()
  return CURRENCY_SYMBOLS[code] || '$'
}

/**
 * Formatea un monto numérico con la divisa e idioma oficial configurados.
 */
export function formatCurrency(amount: number | string, customCurrency?: string): string {
  const num = Number(amount) || 0
  const currencyCode = (customCurrency || getPlatformCurrency()).toUpperCase()
  const locale = CURRENCY_LOCALES[currencyCode] || 'es-ES'

  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currencyCode,
      minimumFractionDigits: currencyCode === 'CLP' ? 0 : 2,
      maximumFractionDigits: currencyCode === 'CLP' ? 0 : 2,
    }).format(num)
  } catch {
    const symbol = getCurrencySymbol(currencyCode)
    return `${symbol}${num.toFixed(2)}`
  }
}

/**
 * Convierte un monto a centavos enteros para Stripe Checkout Session.
 */
export function toStripeCents(amount: number | string): number {
  return Math.round(Number(amount) * 100)
}
