export type OutboxEventStatus = 'pending' | 'processing' | 'completed' | 'failed'

export type OutboxEventType =
  | 'appointment.created'
  | 'appointment.cancelled'
  | 'appointment.rescheduled'
  | 'appointment.closed'
  | 'prescription.issued'
  | 'record.published'
  | (string & {})

export interface OutboxEventRecord {
  id: string
  event_type: string
  aggregate_type: string
  aggregate_id: string
  payload: Record<string, unknown>
  status: OutboxEventStatus
  retry_count: number
  max_retries: number
  last_error?: string | null
  scheduled_for: string
  processed_at?: string | null
  created_at: string
}

export interface CreateOutboxEventDTO {
  eventType: string
  aggregateType: string
  aggregateId: string
  payload: Record<string, unknown>
  scheduledFor?: Date | string
  maxRetries?: number
}

export interface OutboxDispatchResult {
  eventId: string
  eventType: string
  success: boolean
  error?: string
}

export interface OutboxBatchProcessResult {
  total: number
  succeeded: number
  failed: number
  results: OutboxDispatchResult[]
}
