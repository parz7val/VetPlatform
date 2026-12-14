import { getRoomNameFor } from './video-provider'

export function getVideoCallRoomFor(appointmentId: string): string {
  return getRoomNameFor(appointmentId)
}

export function getVideoCallUrlFor(appointmentId: string): string {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://example.com').replace(/\/+$/, '')
  return `${baseUrl}/owner/appointments/${encodeURIComponent(appointmentId)}`
}
