'use client'

import React from 'react'
import Link from 'next/link'
import { Menu } from 'lucide-react'
import VetPlatformLogo from '@/components/shared/VetPlatformLogo'
import Avatar from '@/components/shared/Avatar'
import NotificationsBell from '@/components/shared/NotificationsBell'
import AvailabilityToggle from '@/components/vet/AvailabilityToggle'
import LiveLocationToggle from '@/components/vet/LiveLocationToggle'
import LogoutSidebarButton from './LogoutSidebarButton'
import { NavBadge } from './VetNavBadge'
import { VET_NAV_ITEMS, getVetRoleLabel, isNavItemActive, type NavItem } from './vet-nav-items'

interface VetDesktopSidebarProps {
  sidebarHidden: boolean
  toggleSidebarHidden: () => void
  userName: string
  avatarUrl?: string | null
  role?: string | null
  gender?: string | null
  pendingAppointments?: number
  vetId?: string | null
  currentPath: string
  available: boolean
  toggleAvailability: () => void
  tracking: {
    isActive: boolean
    isTracking: boolean
    error: string | null
    isDegraded: boolean
    setIsActive: (active: boolean) => void
  }
  isTester?: boolean
}

export default function VetDesktopSidebar({
  sidebarHidden,
  toggleSidebarHidden,
  userName,
  avatarUrl,
  role,
  gender,
  pendingAppointments = 0,
  vetId,
  currentPath,
  available,
  toggleAvailability,
  tracking,
  isTester = false,
}: VetDesktopSidebarProps) {
  const visibleNav = VET_NAV_ITEMS.filter((item) => !item.adminOnly)

  const renderItem = (item: NavItem) => {
    const active = isNavItemActive(currentPath, item.href)
    return (
      <Link
        key={item.href}
        href={item.href}
        className="vp-vet-nav-item"
        data-active={active ? 'true' : 'false'}
      >
        <item.Icon size={16} strokeWidth={active ? 2.25 : 2} className="shrink-0" />
        <span className="truncate">{item.label}</span>
        {item.href === '/vet/appointments' && <NavBadge count={pendingAppointments} />}
      </Link>
    )
  }

  return (
    <aside
      className="vp-vet-sidebar"
      style={{
        transform: sidebarHidden ? 'translateX(-220px)' : 'translateX(0)',
      }}
      aria-label="Navegación principal veterinaria"
    >
      {/* Logo and Collapse Toggle */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-slate-100 gap-1">
        <VetPlatformLogo size="sm" showTagline align="left" />
        <div className="flex items-center gap-0.5 shrink-0">
          {vetId && (
            <NotificationsBell
              profileId={vetId}
              historyHref="/vet/notifications"
              align="left"
              buttonClassName="!h-8 !w-8"
            />
          )}
          <button
            type="button"
            onClick={toggleSidebarHidden}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 border-none bg-transparent cursor-pointer flex items-center justify-center transition-colors"
            title="Ocultar menú lateral"
            style={{ width: 28, height: 28 }}
          >
            <Menu size={16} />
          </button>
        </div>
      </div>

      {/* Profile Card & Availability */}
      <div className="px-5 py-4 border-b border-slate-100 flex flex-col gap-3">
        <Link href="/vet/profile" className="flex items-center gap-3 no-underline group">
          <Avatar url={avatarUrl} name={userName} size={32} type="user" />
          <div className="min-w-0 flex-1">
            <span className="font-semibold text-xs text-slate-800 block truncate group-hover:text-vp-coral transition-colors">
              {userName}
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {role && (
                <span className="text-[10px] text-slate-400 block truncate">
                  {getVetRoleLabel(role, gender)}
                </span>
              )}
              {isTester && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-purple-100 text-purple-700 border border-purple-200">
                  🧪 Tester
                </span>
              )}
            </div>
          </div>
        </Link>
        <AvailabilityToggle available={available} toggle={toggleAvailability} />
        <LiveLocationToggle
          isActive={tracking.isActive}
          isTracking={tracking.isTracking}
          error={tracking.error}
          isDegraded={tracking.isDegraded}
          setIsActive={tracking.setIsActive}
        />
      </div>

      {/* Navigation Middle Area (Scrollable) */}
      <div className="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-y-1">
        {/* Cabecera (Inicio) */}
        {visibleNav.filter((item) => item.category === 'top').map(renderItem)}

        {/* Grupo OPERATIVOS */}
        <div className="text-xs text-slate-400 font-semibold uppercase px-3 mt-4 mb-1 select-none">
          Operativos
        </div>
        {visibleNav.filter((item) => item.category === 'operativos').map(renderItem)}

        {/* Grupo GESTIÓN */}
        <div className="text-xs text-slate-400 font-semibold uppercase px-3 mt-4 mb-1 select-none">
          Gestión
        </div>
        {visibleNav.filter((item) => item.category === 'gestion').map(renderItem)}
      </div>

      {/* Bottom Area (Fixed at bottom) */}
      <div className="mt-auto border-t border-slate-100 p-3 flex flex-col gap-y-1">
        {visibleNav.filter((item) => item.category === 'bottom').map(renderItem)}
        <LogoutSidebarButton />
      </div>
    </aside>
  )
}
