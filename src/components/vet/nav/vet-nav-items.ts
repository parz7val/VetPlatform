import { Home, Calendar, PawPrint, FileText, MessageSquare, Users, Briefcase, Receipt, Settings, type LucideIcon } from 'lucide-react'

export interface NavItem {
  href: string
  Icon: LucideIcon
  label: string
  category: 'top' | 'operativos' | 'gestion' | 'bottom'
  tint?: 'purple'
  alwaysShow?: boolean
  adminOnly?: boolean
}

export const VET_NAV_ITEMS: NavItem[] = [
  { href: '/vet/dashboard',    Icon: Home,          label: 'Inicio',             category: 'top',        alwaysShow: true },
  
  { href: '/vet/appointments', Icon: Calendar,      label: 'Citas',              category: 'operativos', alwaysShow: true },
  { href: '/vet/patients',     Icon: PawPrint,      label: 'Pacientes',          category: 'operativos', alwaysShow: true },
  { href: '/vet/informes',     Icon: FileText,      label: 'Informes y recetas', category: 'operativos', alwaysShow: true },
  { href: '/vet/messages',     Icon: MessageSquare, label: 'Mensajes',           category: 'operativos', alwaysShow: true },
  
  { href: '/vet/equipo',       Icon: Users,         label: 'Equipo',             category: 'gestion',    alwaysShow: true },
  { href: '/vet/servicios',    Icon: Briefcase,     label: 'Servicios',          category: 'gestion',    alwaysShow: true },
  { href: '/vet/facturacion',  Icon: Receipt,       label: 'Facturación',        category: 'gestion',    alwaysShow: true },
  
  { href: '/vet/settings',     Icon: Settings,      label: 'Configuración',      category: 'bottom',     adminOnly: true },
]

export const VET_BOTTOM_NAV_BASE = [
  { href: '/vet/dashboard',    Icon: Home,     label: 'Inicio' },
  { href: '/vet/appointments', Icon: Calendar, label: 'Citas' },
  { href: '/vet/patients',     Icon: PawPrint, label: 'Pacientes' },
]

export function getVetRoleLabel(role?: string | null, gender?: string | null): string {
  if (role === 'veterinarian') {
    if (gender === 'male') return 'Veterinario'
    if (gender === 'female') return 'Veterinaria'
    return 'Veterinario/a'
  }
  return role || ''
}

export function isNavItemActive(currentPath: string, itemHref: string): boolean {
  if (itemHref === '/vet/dashboard') {
    return currentPath === itemHref
  }
  return currentPath === itemHref || currentPath.startsWith(itemHref)
}
