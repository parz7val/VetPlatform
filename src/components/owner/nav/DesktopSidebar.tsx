'use client'

import React from 'react'
import Link from 'next/link'
import { Store, Calendar, User, Plus, MessageSquare, ShoppingBag, FileText, ShieldCheck } from 'lucide-react'
import VetPlatformLogo from '@/components/shared/VetPlatformLogo'

export const desktopItems = [
  { href: '/owner/dashboard',    Icon: User,          label: 'Inicio',    match: '/owner/dashboard' },
  { href: '/owner/plans',        Icon: ShieldCheck,   label: 'Planes',    match: '/owner/plans' },
  { href: '/owner/store',        Icon: ShoppingBag,   label: 'Tienda',    match: '/owner/store' },
  { href: '/owner/messages',     Icon: MessageSquare, label: 'Mensajes',  match: '/owner/messages' },
  { href: '/owner/appointments', Icon: Calendar,      label: 'Citas',      match: '/owner/appointments' },
  { href: '/owner/facturas',     Icon: FileText,      label: 'Facturas',  match: '/owner/facturas' },
  { href: '/directorio',         Icon: Store,         label: 'Mi Vet',     match: '/directorio' },
] as const

interface DesktopSidebarProps {
  currentPath: string
  unreadCount?: number
  pendingRequestsCount: number
  notificationsCount: number
}

export default function DesktopSidebar({
  currentPath,
  unreadCount = 0,
  pendingRequestsCount,
  notificationsCount,
}: DesktopSidebarProps) {
  return (
    <aside className="vp-own-side" aria-label="Navegación principal">
      <Link href="/owner/dashboard" className="vp-own-side-brand">
        <VetPlatformLogo size="md" align="left" />
      </Link>

      <Link
        href="/owner/appointments/book"
        className="vp-own-side-cta no-underline flex items-center justify-center gap-2"
        data-active={currentPath === '/owner/appointments/book' ? 'true' : 'false'}
      >
        <Plus size={16} strokeWidth={2.5} />
        Pedir cita
      </Link>

      <div className="vp-own-side-list">
        {desktopItems.map(item => {
          const active = currentPath.startsWith(item.match)
          const { Icon } = item
          const isDirectorio = item.href === '/directorio'
          const badgeCount = isDirectorio ? (pendingRequestsCount + notificationsCount) : 0

          return (
            <Link
              key={item.href}
              href={item.href}
              className="vp-own-side-item"
              data-active={active ? 'true' : 'false'}
            >
              <div style={{ position: 'relative' }}>
                <Icon size={18} strokeWidth={active ? 2.25 : 1.75} />
                {item.href === '/owner/messages' && unreadCount > 0 && (
                  <span style={{
                    position: 'absolute', top: -6, right: -10,
                    background: 'var(--vp-warning-fg)', color: '#fff',
                    fontSize: 10, fontWeight: 800, padding: '2px 5px',
                    borderRadius: 10, minWidth: 16, textAlign: 'center',
                    lineHeight: 1
                  }}>
                    {unreadCount}
                  </span>
                )}
                {badgeCount > 0 && (
                  <span style={{
                    position: 'absolute', top: -6, right: -10,
                    background: 'var(--vp-danger-fg, #C9504B)', color: '#fff',
                    fontSize: 10, fontWeight: 800, padding: '2px 5px',
                    borderRadius: 10, minWidth: 16, textAlign: 'center',
                    lineHeight: 1
                  }}>
                    {badgeCount}
                  </span>
                )}
              </div>
              <span>{item.label}</span>
            </Link>
          )
        })}
      </div>
    </aside>
  )
}
