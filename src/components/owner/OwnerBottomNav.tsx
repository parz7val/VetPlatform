'use client'

import React, { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useOwnerIncomingCall } from '@/hooks/useOwnerIncomingCall'
import MobileBottomNav from './nav/MobileBottomNav'
import DesktopSidebar from './nav/DesktopSidebar'
import IncomingCallModal from './nav/IncomingCallModal'
import OwnerCallRoomOverlay from './nav/OwnerCallRoomOverlay'
import AppointmentConfirmedToast from '@/components/owner/AppointmentConfirmedToast'
import './nav/owner-nav.css'

interface OwnerBottomNavProps {
  initialPets?: any[]
  unreadCount?: number
}

export default function OwnerBottomNav({ unreadCount = 0 }: OwnerBottomNavProps) {
  const currentPath = usePathname()

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [currentPath])

  const {
    pendingRequestsCount,
    notificationsCount,
    incomingCallAppt,
    openRoom,
    showRating,
    callTokenData,
    callTokenLoading,
    callTokenError,
    isPiP,
    setIsPiP,
    pipPos,
    handleDragStart,
    vetInRoom,
    handleRejectIncomingCall,
    handleAcceptIncomingCall,
    handleCloseRoom,
    handleRatingDone,
  } = useOwnerIncomingCall()

  // Solo mostrar el modal de llamada entrante si el tutor no está en la página específica de la cita
  const showIncomingCallModal = Boolean(
    incomingCallAppt && !openRoom && !currentPath.includes(incomingCallAppt.id)
  )

  return (
    <>
      {/* Navegación móvil inferior */}
      <MobileBottomNav
        currentPath={currentPath}
        pendingRequestsCount={pendingRequestsCount}
        notificationsCount={notificationsCount}
      />

      {/* Sidebar lateral de escritorio */}
      <DesktopSidebar
        currentPath={currentPath}
        unreadCount={unreadCount}
        pendingRequestsCount={pendingRequestsCount}
        notificationsCount={notificationsCount}
      />

      {/* Overlay modal de llamada entrante */}
      {showIncomingCallModal && (
        <IncomingCallModal
          incomingCallAppt={incomingCallAppt}
          vetInRoom={vetInRoom}
          onReject={handleRejectIncomingCall}
          onAccept={handleAcceptIncomingCall}
        />
      )}

      {/* Sala de videollamada (PiP / Fullscreen) y Rating */}
      <OwnerCallRoomOverlay
        openRoom={openRoom}
        incomingCallAppt={incomingCallAppt}
        isPiP={isPiP}
        pipPos={pipPos}
        setIsPiP={setIsPiP}
        handleDragStart={handleDragStart}
        callTokenData={callTokenData}
        callTokenLoading={callTokenLoading}
        callTokenError={callTokenError}
        onCloseRoom={handleCloseRoom}
        showRating={showRating}
        onRatingDone={handleRatingDone}
      />

      {/* Toast emergente de confirmación de cita en tiempo real */}
      <AppointmentConfirmedToast />
    </>
  )
}
