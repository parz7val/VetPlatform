export interface ColleagueProfile {
  id: string
  full_name: string
  email: string
  avatar_url: string | null
  role: string
  specialty?: string | null
  gender?: string | null
  is_available?: boolean
  isColleague?: boolean
}

export interface CurrentUserProfile {
  id: string
  user_id: string
  full_name: string | null
  email: string | null
  avatar_url: string | null
  role: string
  gender?: string | null
  specialty?: string | null
}

export interface VetGroup {
  id: string
  name: string
  memberIds: string[]
  createdAt: string
}

export interface TeamClientPageProps {
  initialColleagues: ColleagueProfile[]
  currentUser?: CurrentUserProfile | null
  unreadCounts?: Record<string, number>
}

export interface ToastMessage {
  id: string
  message: string
  type: 'success' | 'error'
}

export const ROLE_LABELS: Record<string, string> = {
  veterinarian: 'Veterinario/a',
}

export function getRoleLabel(role: string, gender?: string | null): string {
  if (role === 'veterinarian') {
    if (gender === 'male') return 'Veterinario'
    if (gender === 'female') return 'Veterinaria'
    return 'Veterinario/a'
  }
  return ROLE_LABELS[role] ?? role
}

export function initials(name: string): string {
  const parts = name.trim().split(' ').filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  if (parts[0]) return parts[0][0].toUpperCase()
  return 'V'
}
