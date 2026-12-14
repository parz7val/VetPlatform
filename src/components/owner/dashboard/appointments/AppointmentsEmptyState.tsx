'use client'

import React from 'react'
import { Calendar, Plus } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'

interface AppointmentsEmptyStateProps {
  onNewAppointment?: () => void
}

export default function AppointmentsEmptyState({ onNewAppointment }: AppointmentsEmptyStateProps) {
  const handleOpenBooking = () => {
    if (onNewAppointment) {
      onNewAppointment()
    } else {
      window.dispatchEvent(new CustomEvent('openAppointmentModal'))
    }
  }

  return (
    <EmptyState
      icon={Calendar}
      title="No tienes citas pendientes"
      description="Agenda consultas presenciales o videollamadas con tu veterinario de confianza."
      variant="dashed"
      action={{
        label: 'Agendar nueva cita',
        icon: Plus,
        onClick: handleOpenBooking,
      }}
    />
  )
}
