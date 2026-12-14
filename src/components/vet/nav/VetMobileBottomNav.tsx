'use client'

import React from 'react'
import Link from 'next/link'
import { Menu } from 'lucide-react'
import { BottomNavBadge } from './VetNavBadge'
import { VET_BOTTOM_NAV_BASE } from './vet-nav-items'

interface VetMobileBottomNavProps {
  currentPath: string
  pendingAppointments?: number
  onOpenDrawer: () => void
}

export default function VetMobileBottomNav({
  currentPath,
  pendingAppointments = 0,
  onOpenDrawer,
}: VetMobileBottomNavProps) {
  return (
    <nav className="vp-mob-bottom" aria-label="Navegación móvil principal">
      <div className="vp-mob-bottom-inner">
        {VET_BOTTOM_NAV_BASE.map((item) => {
          const active =
            item.href === '/vet/dashboard'
              ? currentPath === item.href
              : currentPath.startsWith(item.href)

          return (
            <Link
              key={item.href}
              href={item.href}
              style={{
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 3,
                padding: '8px 0',
                textDecoration: 'none',
                color: active ? 'var(--vp-coral)' : 'var(--vp-muted)',
                flex: 1,
              }}
            >
              <item.Icon size={22} strokeWidth={active ? 2.5 : 1.75} />
              <span
                style={{
                  fontSize: 10,
                  fontFamily: 'var(--vp-font-body)',
                  fontWeight: active ? 600 : 400,
                }}
              >
                {item.label}
              </span>
              {item.href === '/vet/appointments' && (
                <BottomNavBadge count={pendingAppointments} />
              )}
            </Link>
          )
        })}

        <button
          type="button"
          onClick={onOpenDrawer}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 3,
            padding: '8px 0',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: 'var(--vp-muted)',
            flex: 1,
          }}
          aria-label="Más opciones"
        >
          <Menu size={22} strokeWidth={1.75} />
          <span
            style={{
              fontSize: 10,
              fontFamily: 'var(--vp-font-body)',
              fontWeight: 400,
            }}
          >
            Más
          </span>
        </button>
      </div>
    </nav>
  )
}
