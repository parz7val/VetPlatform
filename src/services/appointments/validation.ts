import { z } from 'zod'

export const appointmentSchema = z.object({
  petId: z.string().uuid('ID de mascota inválido'),
  vetId: z.string().uuid('ID de veterinario inválido'),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha inválido'),
  appointmentTime: z.string().regex(/^\d{2}:\d{2}$/, 'Formato de hora inválido'),
  reason: z.string().min(1, 'El motivo de la cita es obligatorio'),
  appointmentType: z.enum(['inmediata', 'programada']),
  modality: z.enum(['presencial', 'videollamada']),
  duration: z.number().int().positive('La duración debe ser mayor a 0'),
  services: z.array(z.object({
    id: z.string().uuid('ID de servicio inválido'),
    price: z.number().min(0, 'El precio del servicio debe ser mayor o igual a 0')
  })).default([])
})

export type AppointmentInput = z.infer<typeof appointmentSchema>
