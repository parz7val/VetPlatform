import { z } from 'zod'

export const bookingPayloadSchema = z.object({
  petId: z.string().uuid({ message: 'El ID de la mascota es inválido.' }),
  vetId: z.string().uuid({ message: 'El ID del veterinario es inválido.' }),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'La fecha debe estar en formato YYYY-MM-DD.' }),
  appointmentTime: z.string().regex(/^\d{2}:\d{2}$/, { message: 'La hora debe estar en formato HH:MM.' }),
  reason: z.string().min(1, { message: 'Por favor, indica brevemente el motivo de la consulta.' }),
  appointmentType: z.enum(['programada', 'inmediata']),
  modality: z.enum(['presencial', 'videollamada']),
  duration: z.number().min(1, { message: 'La duración debe ser mayor a 0 minutos.' }),
  services: z.array(
    z.object({
      id: z.string().uuid(),
      price: z.number().min(0)
    })
  ).min(1, { message: 'Debes seleccionar al menos un servicio médico.' })
})

export type BookingPayload = z.infer<typeof bookingPayloadSchema>

/**
 * Data Transfer Object (DTO) inmutable para transporte entre la UI y la Server Action
 */
export type BookingConfirmDTO = Readonly<{
  petId: string
  vetId: string
  appointmentDate: string
  appointmentTime: string
  reason: string
  appointmentType: 'programada' | 'inmediata'
  modality: 'presencial' | 'videollamada'
  duration: number
  services: ReadonlyArray<Readonly<{ id: string; price: number }>>
}>

export function buildBookingConfirmDTO(input: {
  petId: string | null
  vetId: string | null
  appointmentDate: string | null
  appointmentTime: string | null
  reason: string
  appointmentType: 'programada' | 'inmediata'
  modality: 'presencial' | 'videollamada' | null
  services: Array<{ id: string; price: number | string; duration_minutes: number }>
}): BookingConfirmDTO {
  const totalDuration = input.services.reduce((acc, s) => acc + (s.duration_minutes || 30), 0) || 30
  
  return Object.freeze({
    petId: input.petId ?? '',
    vetId: input.vetId ?? '',
    appointmentDate: input.appointmentDate ?? '',
    appointmentTime: input.appointmentTime ?? '',
    reason: input.reason.trim(),
    appointmentType: input.appointmentType,
    modality: input.modality ?? 'presencial',
    duration: totalDuration,
    services: Object.freeze(
      input.services.map(s => Object.freeze({ id: s.id, price: Number(s.price) }))
    )
  })
}
