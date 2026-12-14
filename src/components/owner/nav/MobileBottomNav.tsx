'use client'

import React from 'react'
import Link from 'next/link'
import { Store, Calendar, User, Plus, ShoppingBag } from 'lucide-react'

export const navItems = [
  { href: '/owner/dashboard',    Icon: User,        label: 'Inicio',    match: '/owner/dashboard' },
  { href: '/owner/appointments', Icon: Calendar,    label: 'Citas',      match: '/owner/appointments' },
  { href: '/owner/store',        Icon: ShoppingBag, label: 'Tienda',     match: '/owner/store' },
  { href: '/directorio',         Icon: Store,       label: 'Mi Vet',     match: '/directorio' },
] as const

interface MobileBottomNavProps {
  currentPath: string
  pendingRequestsCount: number
  notificationsCount: number
}

function BottomLink({
  item,
  active,
  badge = 0,
}: {
  item: { href: string; Icon: typeof Store; label: string }
  active: boolean
  badge?: number
}) {
  const { Icon } = item
  return (
    <Link href={item.href} className="vp-own-link" data-active={active ? 'true' : 'false'}>
      <div style={{ position: 'relative' }}>
        <Icon size={22} strokeWidth={active ? 2.25 : 1.75} />
        {badge > 0 && (
          <span style={{
            position: 'absolute', top: -4, right: -8,
            background: 'var(--vp-warning-fg)', color: '#fff',
            fontSize: 9, fontWeight: 800, padding: '2px 4px',
            borderRadius: 10, minWidth: 14, textAlign: 'center',
            lineHeight: 1
          }}>
            {badge}
          </span>
        )}
      </div>
      <span className="vp-own-link-label">{item.label}</span>
    </Link>
  )
}

export default function MobileBottomNav({
  currentPath,
  pendingRequestsCount,
  notificationsCount,
}: MobileBottomNavProps) {
  return (
    <nav className="vp-own-bot" aria-label="Navegación principal">
      <div className="vp-own-bot-inner">
        {navItems.slice(0, 2).map(item => (
          <BottomLink key={item.href} item={item} active={currentPath.startsWith(item.match)} badge={0} />
        ))}

        <Link
          href="/owner/appointments/book"
          className="vp-own-fab"
          aria-label="Pedir cita"
          data-active={currentPath === '/owner/appointments/book' ? 'true' : 'false'}
        >
          <span className="vp-own-fab-circle">
            <Plus size={24} strokeWidth={2.75} />
          </span>
          <span className="vp-own-fab-label">Pedir cita</span>
        </Link>

        {navItems.slice(2).map(item => {
          const isDirectorio = item.href === '/directorio'
          return (
            <BottomLink 
              key={item.href} 
              item={item} 
              active={currentPath.startsWith(item.match)} 
              badge={isDirectorio ? (pendingRequestsCount + notificationsCount) : 0} 
            />
          )
        })}
      </div>
    </nav>
  )
}
