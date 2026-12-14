/**
 * Consultations Domain Service (ADR 003)
 *
 * Contexto especializado de Expediente Clínico, Anamnesis y Notas Médicas.
 * Coexiste de forma transparente con appointments mediante réplica bidireccional en BD.
 */
import { createAdminClient } from '@/lib/supabase/admin'
import { Consultation, ConsultationStatus } from '@/types'

/**
 * Obtiene la consulta clínica vinculada a una reserva/cita.
 */
export async function getConsultationByBookingId(bookingId: string): Promise<Consultation | null> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('consultations')
    .select('*')
    .eq('booking_id', bookingId)
    .maybeSingle()

  if (error || !data) return null
  return data as Consultation
}

/**
 * Actualiza el motivo, notas clínicas o estado de una consulta.
 */
export async function updateConsultationNotes(
  bookingId: string,
  params: { reason?: string; notes?: string; status?: ConsultationStatus }
): Promise<{ success: boolean; error?: string }> {
  const admin = createAdminClient()
  const payload: Record<string, any> = {
    updated_at: new Date().toISOString()
  }
  if (params.reason !== undefined) payload.reason = params.reason
  if (params.notes !== undefined) payload.notes = params.notes
  if (params.status !== undefined) payload.status = params.status

  const { error } = await admin
    .from('consultations')
    .update(payload)
    .eq('booking_id', bookingId)

  if (error) {
    return { success: false, error: error.message }
  }
  return { success: true }
}
