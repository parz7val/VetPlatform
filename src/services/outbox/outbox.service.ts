import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import type {
  CreateOutboxEventDTO,
  OutboxBatchProcessResult,
  OutboxDispatchResult,
  OutboxEventRecord,
} from '@/types/outbox'
import { OUTBOX_HANDLERS } from './handlers'

/**
 * Encola un evento de dominio en la tabla outbox_events.
 * Debe ser ejecutado dentro del mismo cliente o transacción que la mutación de dominio.
 */
export async function queueOutboxEvent(
  client: SupabaseClient,
  dto: CreateOutboxEventDTO
): Promise<{ success: boolean; eventId?: string; error?: string }> {
  try {
    const scheduledFor = dto.scheduledFor
      ? new Date(dto.scheduledFor).toISOString()
      : new Date().toISOString()

    const { error } = await client
      .from('outbox_events')
      .insert({
        event_type: dto.eventType,
        aggregate_type: dto.aggregateType,
        aggregate_id: dto.aggregateId,
        payload: dto.payload,
        status: 'pending',
        retry_count: 0,
        max_retries: dto.maxRetries ?? 5,
        scheduled_for: scheduledFor,
      })

    if (error) {
      console.error('[outbox.queue] Error al insertar evento outbox:', error?.message)
      return { success: false, error: error?.message || 'Error al persistir evento en outbox' }
    }

    return { success: true }
  } catch (err: any) {
    console.error('[outbox.queue] Excepción inesperada:', err)
    return { success: false, error: err.message || 'Excepción al encolar evento en outbox' }
  }
}

/**
 * Procesa un lote de eventos outbox pendientes que ya cumplieron su tiempo programado.
 * Implementa concurrencia optimista para evitar duplicación entre workers paralelos
 * y reintentos con backoff exponencial en caso de fallo.
 */
export async function processOutboxEvents(options?: {
  limit?: number
  client?: SupabaseClient
}): Promise<OutboxBatchProcessResult> {
  const limit = options?.limit ?? 25
  const admin = options?.client ?? createAdminClient()
  const nowIso = new Date().toISOString()
  const timeoutIso = new Date(Date.now() - 5 * 60 * 1000).toISOString() // 5 minutos de timeout

  // 1. Consultar eventos pendientes listos para ejecución (incluyendo huérfanos)
  const { data: candidates, error: fetchErr } = await admin
    .from('outbox_events')
    .select('*')
    .or(`status.eq.pending,and(status.eq.processing,processed_at.lte.${timeoutIso})`)
    .lte('scheduled_for', nowIso)
    .order('scheduled_for', { ascending: true })
    .limit(limit)

  if (fetchErr) {
    console.error('[outbox.process] Error al consultar eventos outbox:', fetchErr.message)
    return { total: 0, succeeded: 0, failed: 0, results: [] }
  }

  if (!candidates || candidates.length === 0) {
    return { total: 0, succeeded: 0, failed: 0, results: [] }
  }

  const results: OutboxDispatchResult[] = []
  let succeeded = 0
  let failed = 0

  for (const candidate of candidates as OutboxEventRecord[]) {
    // 2. Bloqueo optimista: reclamar el evento atómicamente cambiando status a 'processing'
    let lockQuery = admin
      .from('outbox_events')
      .update({
        status: 'processing',
        processed_at: new Date().toISOString(),
      })
      .eq('id', candidate.id)
      .eq('status', candidate.status)
      
    if (candidate.processed_at) {
      lockQuery = lockQuery.eq('processed_at', candidate.processed_at)
    } else {
      lockQuery = lockQuery.is('processed_at', null)
    }

    const { data: locked, error: lockErr } = await lockQuery
      .select('*')
      .maybeSingle()

    if (lockErr || !locked) {
      // Evento ya reclamado por otro worker concurrente
      continue
    }

    const event = locked as OutboxEventRecord
    const handler = OUTBOX_HANDLERS[event.event_type]

    if (!handler) {
      const missingError = `No existe manejador registrado para el evento ${event.event_type}`
      console.warn(`[outbox.process] ${missingError} (id=${event.id})`)

      await admin
        .from('outbox_events')
        .update({
          status: 'failed',
          last_error: missingError,
          processed_at: new Date().toISOString(),
        })
        .eq('id', event.id)

      failed++
      results.push({
        eventId: event.id,
        eventType: event.event_type,
        success: false,
        error: missingError,
      })
      continue
    }

    try {
      // 3. Ejecución del manejador específico
      await handler(event, admin)

      // 4. Marcar como completado
      await admin
        .from('outbox_events')
        .update({
          status: 'completed',
          processed_at: new Date().toISOString(),
          last_error: null,
        })
        .eq('id', event.id)

      succeeded++
      results.push({
        eventId: event.id,
        eventType: event.event_type,
        success: true,
      })
    } catch (handlerErr: any) {
      const errMsg = handlerErr?.message || String(handlerErr)
      console.error(`[outbox.process] Error al procesar evento ${event.event_type} (${event.id}):`, errMsg)

      const nextRetryCount = (event.retry_count || 0) + 1
      const isDeadLetter = nextRetryCount >= event.max_retries

      // Backoff exponencial: 30s, 60s, 120s, 240s... máximo 24h
      const backoffSeconds = Math.min(Math.pow(2, nextRetryCount) * 30, 86400)
      const nextScheduled = new Date(Date.now() + backoffSeconds * 1000).toISOString()

      await admin
        .from('outbox_events')
        .update({
          status: isDeadLetter ? 'failed' : 'pending',
          retry_count: nextRetryCount,
          last_error: errMsg,
          scheduled_for: nextScheduled,
          processed_at: new Date().toISOString(),
        })
        .eq('id', event.id)

      failed++
      results.push({
        eventId: event.id,
        eventType: event.event_type,
        success: false,
        error: errMsg,
      })
    }
  }

  return {
    total: results.length,
    succeeded,
    failed,
    results,
  }
}
