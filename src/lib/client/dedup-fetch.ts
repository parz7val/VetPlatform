/**
 * Deduplicador de Peticiones y Caché en Cliente (Client-side Request Deduplication)
 *
 * Evita que múltiples componentes renderizados al mismo tiempo (o Strict Mode de React)
 * disparen peticiones HTTP duplicadas al servidor para el mismo endpoint.
 */

const inflightPromises = new Map<string, Promise<any>>()
const cacheMemory = new Map<string, { data: any; timestamp: number }>()

/**
 * Realiza una petición GET deduplicada.
 * Si ya hay una petición idéntica en vuelo, reutiliza la misma promesa.
 * Si los datos fueron obtenidos en los últimos `ttlMs` (por defecto 5 segundos), los sirve desde memoria.
 */
export async function fetchDeduplicated<T = any>(
  url: string,
  options?: RequestInit,
  ttlMs = 5000
): Promise<T> {
  const method = options?.method?.toUpperCase() ?? 'GET'

  if (method !== 'GET') {
    const res = await fetch(url, options)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json() as Promise<T>
  }

  // 1. Servir desde caché si está fresco
  const cached = cacheMemory.get(url)
  if (cached && Date.now() - cached.timestamp < ttlMs) {
    return cached.data as T
  }

  // 2. Reutilizar promesa en vuelo si ya existe
  if (inflightPromises.has(url)) {
    return inflightPromises.get(url) as Promise<T>
  }

  // 3. Disparar petición y registrar promesa en vuelo
  const promise = (async () => {
    try {
      const res = await fetch(url, options)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      cacheMemory.set(url, { data, timestamp: Date.now() })
      return data as T
    } catch (err) {
      // Si falla la red, expirar inmediatamente la caché para permitir reintentos
      cacheMemory.delete(url)
      throw err
    } finally {
      inflightPromises.delete(url)
    }
  })()

  inflightPromises.set(url, promise)
  return promise
}

/**
 * Invalida manualmente la caché local para un endpoint específico.
 */
export function invalidateDeduplicatedCache(urlPattern?: string) {
  if (!urlPattern) {
    cacheMemory.clear()
    return
  }
  for (const key of cacheMemory.keys()) {
    if (key.includes(urlPattern)) {
      cacheMemory.delete(key)
    }
  }
}
