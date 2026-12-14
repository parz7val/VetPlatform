export async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  })
  const data: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    const serverError = (data as { error?: unknown } | null)?.error
    throw new Error(typeof serverError === 'string' ? serverError : 'Error inesperado del servidor')
  }
  return data as T
}
