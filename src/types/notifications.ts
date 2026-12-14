/** Shape returned by GET /api/owner/appointments/confirmation. */
export type ConfirmedAppointment = {
  id:              string
  petName:         string
  vetName:         string
  clinicName:      string
  appointmentDate: string
  appointmentTime: string
  isVirtual:       boolean
  videoCallUrl:   string
  conversationId:  string | null
}
