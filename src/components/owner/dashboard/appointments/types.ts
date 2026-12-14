export interface DashboardAppointment {
  id: string
  appointment_date: string
  appointment_time: string
  reason?: string | null
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed' | string
  modality: 'presencial' | 'videollamada' | string
  vet_id?: string
  pets?: {
    name: string
    assigned_vet_id?: string
    assigned_vet?: { avatar_url?: string | null } | { avatar_url?: string | null }[] | null
  } | null
  vet?: { avatar_url?: string | null } | { avatar_url?: string | null }[] | null
  appointment_services?: Array<{
    medical_services?: { name: string } | null
  }> | null
}

export interface AppointmentsWidgetProps {
  appointments?: DashboardAppointment[]
  onSelectAppointment?: (appt: DashboardAppointment) => void
  loadingApptId?: string | null
  onNewAppointment?: () => void
}

export interface AppointmentItemProps {
  appointment: DashboardAppointment
  isLoading?: boolean
  isDisabled?: boolean
  onSelect?: (appt: DashboardAppointment) => void
}
