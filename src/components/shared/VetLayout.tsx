'use client'

import React, { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { Menu } from 'lucide-react'
import { useVetTracking } from '@/hooks/useVetTracking'
import { useVetIncomingCall } from '@/hooks/useVetIncomingCall'
import GlobalPresenceTracker from '@/components/shared/GlobalPresenceTracker'
import VetDesktopSidebar from '@/components/vet/nav/VetDesktopSidebar'
import VetMobileHeader from '@/components/vet/nav/VetMobileHeader'
import VetMobileDrawer from '@/components/vet/nav/VetMobileDrawer'
import VetMobileBottomNav from '@/components/vet/nav/VetMobileBottomNav'
import VetIncomingCallModal from '@/components/vet/nav/VetIncomingCallModal'
import '@/components/vet/nav/vet-nav.css'

interface VetLayoutProps {
  children: React.ReactNode
  userName: string
  avatarUrl?: string | null
  role?: string | null
  gender?: string | null
  pendingAppointments?: number
  vetId?: string | null
  isTester?: boolean
}

export default function VetLayout({
  children,
  userName,
  avatarUrl,
  role,
  gender,
  pendingAppointments = 0,
  vetId,
  isTester = false,
}: VetLayoutProps) {
  const currentPath = usePathname()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [sidebarHidden, setSidebarHidden] = useState(false)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('vet_sidebar_hidden')
      if (stored === 'true') {
        setSidebarHidden(true)
      }
    }
  }, [])

  const toggleSidebarHidden = () => {
    const newVal = !sidebarHidden
    setSidebarHidden(newVal)
    if (typeof window !== 'undefined') {
      localStorage.setItem('vet_sidebar_hidden', String(newVal))
    }
  }

  useEffect(() => {
    setDrawerOpen(false)
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [currentPath])

  const tracking = useVetTracking()
  const {
    available,
    incoming,
    isPostponing,
    setIsPostponing,
    toggleAvailability,
    acceptCall,
    rejectCall,
  } = useVetIncomingCall(vetId)

  return (
    <div style={{ minHeight: '100vh', display: 'flex', background: 'var(--vp-bg)' }}>
      {vetId && <GlobalPresenceTracker profileId={vetId} role="veterinarian" />}

      {/* ── DESKTOP SIDEBAR ── */}
      <VetDesktopSidebar
        sidebarHidden={sidebarHidden}
        toggleSidebarHidden={toggleSidebarHidden}
        userName={userName}
        avatarUrl={avatarUrl}
        role={role}
        gender={gender}
        pendingAppointments={pendingAppointments}
        vetId={vetId}
        currentPath={currentPath}
        available={available}
        toggleAvailability={toggleAvailability}
        tracking={tracking}
        isTester={isTester}
      />

      {/* ── MOBILE TOP HEADER ── */}
      <VetMobileHeader
        userName={userName}
        avatarUrl={avatarUrl}
        vetId={vetId}
        isTester={isTester}
        onOpenDrawer={() => setDrawerOpen(true)}
      />

      {/* ── MOBILE SLIDE-OUT DRAWER ── */}
      <VetMobileDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        userName={userName}
        avatarUrl={avatarUrl}
        role={role}
        gender={gender}
        pendingAppointments={pendingAppointments}
        currentPath={currentPath}
        available={available}
        toggleAvailability={toggleAvailability}
        tracking={tracking}
        isTester={isTester}
      />

      {/* ── MAIN CONTENT ── */}
      <main
        className="vp-main-content transition-all duration-300"
        style={{
          flex: 1,
          marginLeft: sidebarHidden ? 0 : 220,
          paddingTop: 32,
          paddingRight: 32,
          paddingBottom: 32,
          paddingLeft: sidebarHidden ? 68 : 32,
          position: 'relative',
        }}
      >
        {sidebarHidden && (
          <button
            type="button"
            onClick={toggleSidebarHidden}
            className="hidden md:flex fixed top-4 left-4 z-20 p-2 rounded-xl bg-white border border-slate-200 shadow-md hover:bg-slate-50 text-slate-600 cursor-pointer items-center justify-center transition-all"
            style={{ width: 38, height: 38 }}
            title="Mostrar menú lateral"
          >
            <Menu size={18} strokeWidth={2} />
          </button>
        )}
        {children}
      </main>

      {/* ── MOBILE BOTTOM NAV ── */}
      <VetMobileBottomNav
        currentPath={currentPath}
        pendingAppointments={pendingAppointments}
        onOpenDrawer={() => setDrawerOpen(true)}
      />

      {/* ── INCOMING CALL MODAL OVERLAY ── */}
      <VetIncomingCallModal
        incoming={incoming}
        isPostponing={isPostponing}
        setIsPostponing={setIsPostponing}
        onAccept={acceptCall}
        onReject={rejectCall}
      />
    </div>
  )
}
