export const LS_KEY = 'pf_accounts'

export type SavedAccount = {
  email: string
  name: string
  role: string
  avatar_url?: string
}

export function readAccounts(): SavedAccount[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (a): a is SavedAccount =>
        typeof a === 'object' &&
        a !== null &&
        typeof a.email === 'string' &&
        a.email.trim().length > 0
    )
  } catch {
    return []
  }
}

export function saveAccount(account: SavedAccount) {
  if (typeof window === 'undefined' || !account.email) return

  const emailLower = account.email.trim().toLowerCase()
  const currentAccounts = readAccounts()

  const existingIndex = currentAccounts.findIndex(a => a.email.toLowerCase() === emailLower)
  const existing = existingIndex >= 0 ? currentAccounts[existingIndex] : null

  // Determinar el mejor nombre y rol disponible
  let bestName = account.name?.trim() || ''
  if (!bestName || bestName === emailLower) {
    bestName = existing?.name && existing.name !== emailLower ? existing.name : emailLower
  }

  let bestRole = account.role?.trim() || ''
  if (!bestRole) {
    bestRole = existing?.role || ''
  }

  const updatedAccount: SavedAccount = {
    email: emailLower,
    name: bestName,
    role: bestRole,
    avatar_url: account.avatar_url || existing?.avatar_url || ''
  }

  // Filtrar duplicados y poner la cuenta actual al inicio
  const filtered = currentAccounts.filter(a => a.email.toLowerCase() !== emailLower)
  filtered.unshift(updatedAccount)

  // Guardar hasta 10 cuentas recientes
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(filtered.slice(0, 10)))
  } catch (err) {
    console.error('[accounts] Error saving account to localStorage:', err)
  }
}

export function removeAccount(email: string) {
  if (typeof window === 'undefined' || !email) return
  const emailLower = email.trim().toLowerCase()
  const accounts = readAccounts().filter(a => a.email.toLowerCase() !== emailLower)
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(accounts))
  } catch (err) {
    console.error('[accounts] Error removing account from localStorage:', err)
  }
}
