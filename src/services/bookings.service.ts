/**
 * Bookings Domain Service (ADR 003)
 *
 * Contexto especializado de Agendamiento y Reserva de Slots.
 * Coexiste de forma transparente con appointments mediante réplica bidireccional en BD.
 */
import { createAdminClient } from '@/lib/supabase/admin'
import { Booking, BookingStatus, BookingType, BookingModality } from '@/types'

export interface CreateBookingDTO {
  id?: string
  ownerId: string
  vetId?: string | null
  petId: string
  bookingDate: string
  bookingTime: string
  durationMinutes?: number
  bookingType: BookingType
  modality: BookingModality
  isVirtual?: boolean
  cancellationReason?: string | null
}

/**
 * Obtiene una reserva por su ID único.
 */
export async function getBookingById(bookingId: string): Promise<Booking | null> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('bookings')
    .select('*')
    .eq('id', bookingId)
    .maybeSingle()

  if (error || !data) return null
  return data as Booking
}

/**
 * Lista las reservas correspondientes a un tutor específico.
 */
export async function getBookingsForOwner(ownerId: string): Promise<Booking[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('bookings')
    .select('*')
    .eq('owner_id', ownerId)
    .order('booking_date', { ascending: false })

  if (error || !data) return []
  return data as Booking[]
}

/**
 * Lista las reservas asignadas a un veterinario específico.
 */
export async function getBookingsForVet(vetId: string): Promise<Booking[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('bookings')
    .select('*')
    .eq('vet_id', vetId)
    .order('booking_date', { ascending: false })

  if (error || !data) return []
  return data as Booking[]
}

/**
 * Actualiza el estado de una reserva en el dominio de agendamiento.
 */
export async function updateBookingStatus(
  bookingId: string,
  newStatus: BookingStatus,
  cancellationReason?: string
): Promise<{ success: boolean; error?: string }> {
  const allowedStatuses: BookingStatus[] = ['pending', 'confirmed', 'completed', 'cancelled', 'expired']
  if (!allowedStatuses.includes(newStatus)) {
    return {
      success: false,
      error: `Estado '${newStatus}' no admitido para reservas sincronizadas con appointments.`
    }
  }

  const admin = createAdminClient()
  const payload: Record<string, any> = {
    status: newStatus,
    updated_at: new Date().toISOString()
  }
  if (cancellationReason !== undefined) {
    payload.cancellation_reason = cancellationReason
  }

  const { error } = await admin
    .from('bookings')
    .update(payload)
    .eq('id', bookingId)

  if (error) {
    return { success: false, error: error.message }
  }
  return { success: true }
}

/**
 * Crea una nueva reserva en la tabla de bookings directamente.
 */
export async function createBooking(dto: CreateBookingDTO): Promise<{ success: boolean; bookingId?: string; error?: string }> {
  const admin = createAdminClient()
  const insertPayload: Record<string, any> = {
    owner_id: dto.ownerId,
    vet_id: dto.vetId || null,
    pet_id: dto.petId,
    booking_date: dto.bookingDate,
    booking_time: dto.bookingTime,
    duration_minutes: dto.durationMinutes ?? 30,
    booking_type: dto.bookingType,
    modality: dto.modality,
    is_virtual: dto.isVirtual ?? (dto.modality === 'videollamada'),
    status: 'pending',
    cancellation_reason: dto.cancellationReason || null,
  }
  if (dto.id) {
    insertPayload.id = dto.id
  }

  const { data, error } = await admin
    .from('bookings')
    .insert(insertPayload)
    .select('id')
    .single()

  if (error || !data) {
    return { success: false, error: error?.message || 'Error al crear la reserva' }
  }

  return { success: true, bookingId: data.id }
}
