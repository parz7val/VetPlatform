'use client'

import React from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'
import Avatar from '@/components/shared/Avatar'
import AvailabilityToggle from '@/components/vet/AvailabilityToggle'
import LiveLocationToggle from '@/components/vet/LiveLocationToggle'
import LogoutSidebarButton from './LogoutSidebarButton'
import { NavBadge } from './VetNavBadge'
import { VET_NAV_ITEMS, getVetRoleLabel, isNavItemActive, type NavItem } from './vet-nav-items'

interface VetMobileDrawerProps {
  isOpen: boolean
  onClose: () => void
  userName: string
  avatarUrl?: string | null
  role?: string | null
  gender?: string | null
  pendingAppointments?: number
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

export default function VetMobileDrawer({
  isOpen,
  onClose,
  userName,
  avatarUrl,
  role,
  gender,
  pendingAppointments = 0,
  currentPath,
  available,
  toggleAvailability,
  tracking,
  isTester = false,
}: VetMobileDrawerProps) {
  if (!isOpen) return null

  const visibleNav = VET_NAV_ITEMS.filter((item) => !item.adminOnly)

  const renderMobileItem = (item: NavItem) => {
    const active = isNavItemActive(currentPath, item.href)
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onClose}
        className="vp-vet-drawer-nav-item"
        data-active={active ? 'true' : 'false'}
      >
        <item.Icon size={18} strokeWidth={active ? 2.25 : 2} className="shrink-0" />
        <span className="truncate">{item.label}</span>
        {item.href === '/vet/appointments' && <NavBadge count={pendingAppointments} />}
      </Link>
    )
  }

  return (
    <div className="fixed inset-0 z-50">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/45"
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <div className="vp-drawer">
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-100">
          <Link
            href="/vet/profile"
            onClick={onClose}
            className="flex items-center gap-2.5 no-underline min-w-0"
          >
            <Avatar url={avatarUrl} name={userName} size={38} type="user" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-800 m-0 truncate max-w-[160px]">
                {userName}
              </p>
              <div className="flex items-center gap-1.5 flex-wrap">
                {role && (
                  <p className="text-xs text-slate-400 m-0 truncate">
                    {getVetRoleLabel(role, gender)}
                  </p>
                )}
                {isTester && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-purple-100 text-purple-700 border border-purple-200">
                    🧪 Tester
                  </span>
                )}
              </div>
            </div>
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar menú"
            className="w-8 h-8 rounded-lg border border-slate-200 bg-transparent cursor-pointer flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-colors"
          >
            <X size={16} strokeWidth={2} />
          </button>
        </div>

        {/* Mobile Navigation List */}
        <div className="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-y-1">
          {/* Cabecera (Inicio) */}
          {visibleNav.filter((item) => item.category === 'top').map(renderMobileItem)}

          {/* Grupo OPERATIVOS */}
          <div className="text-xs text-slate-400 font-semibold uppercase px-3 mt-4 mb-1 select-none">
            Operativos
          </div>
          {visibleNav.filter((item) => item.category === 'operativos').map(renderMobileItem)}

          {/* Grupo GESTIÓN */}
          <div className="text-xs text-slate-400 font-semibold uppercase px-3 mt-4 mb-1 select-none">
            Gestión
          </div>
          {visibleNav.filter((item) => item.category === 'gestion').map(renderMobileItem)}
        </div>

        {/* Drawer Bottom Area */}
        <div className="border-t border-slate-100 p-3 flex flex-col gap-y-1">
          <div className="px-3 py-1.5 flex flex-col gap-2.5">
            <AvailabilityToggle available={available} toggle={toggleAvailability} />
            <LiveLocationToggle
              isActive={tracking.isActive}
              isTracking={tracking.isTracking}
              error={tracking.error}
              isDegraded={tracking.isDegraded}
              setIsActive={tracking.setIsActive}
            />
          </div>
          {visibleNav.filter((item) => item.category === 'bottom').map(renderMobileItem)}
          <LogoutSidebarButton onClick={onClose} />
        </div>
      </div>
    </div>
  )
}
