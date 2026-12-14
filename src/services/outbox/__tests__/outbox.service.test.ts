import { describe, it, expect, vi, beforeEach } from 'vitest'
import { queueOutboxEvent, processOutboxEvents } from '../outbox.service'
import { OUTBOX_HANDLERS } from '../handlers'
import * as supabaseAdminModule from '@/lib/supabase/admin'
import type { OutboxEventRecord } from '@/types/outbox'

describe('Transactional Outbox Service', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  describe('queueOutboxEvent', () => {
    it('encola un evento exitosamente en la tabla outbox_events', async () => {
      const mockInsert = vi.fn().mockResolvedValue({ error: null })
      const mockClient = {
        from: vi.fn().mockReturnValue({ insert: mockInsert }),
      } as any

      const result = await queueOutboxEvent(mockClient, {
        eventType: 'appointment.created',
        aggregateType: 'appointment',
        aggregateId: '00000000-0000-0000-0000-000000000001',
        payload: { petName: 'Firulais', ownerEmail: 'owner@test.com' },
      })

      expect(mockClient.from).toHaveBeenCalledWith('outbox_events')
      expect(mockInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: 'appointment.created',
          aggregate_type: 'appointment',
          aggregate_id: '00000000-0000-0000-0000-000000000001',
          status: 'pending',
          retry_count: 0,
          max_retries: 5,
        })
      )
      expect(result).toEqual({ success: true })
    })

    it('retorna error cuando la inserción en base de datos falla', async () => {
      const mockInsert = vi.fn().mockResolvedValue({ error: { message: 'DB connection error' } })
      const mockClient = {
        from: vi.fn().mockReturnValue({ insert: mockInsert }),
      } as any

      const result = await queueOutboxEvent(mockClient, {
        eventType: 'appointment.cancelled',
        aggregateType: 'appointment',
        aggregateId: '00000000-0000-0000-0000-000000000002',
        payload: {},
      })

      expect(result.success).toBe(false)
      expect(result.error).toContain('DB connection error')
    })
  })

  describe('processOutboxEvents', () => {
    it('no procesa nada si no hay eventos pendientes listos', async () => {
      const mockAdmin = {
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            or: vi.fn().mockReturnValue({
              lte: vi.fn().mockReturnValue({
                order: vi.fn().mockReturnValue({
                  limit: vi.fn().mockResolvedValue({ data: [], error: null }),
                }),
              }),
            }),
          }),
        }),
      } as any

      vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockAdmin)

      const result = await processOutboxEvents({ limit: 10, client: mockAdmin })
      expect(result.total).toBe(0)
      expect(result.succeeded).toBe(0)
      expect(result.failed).toBe(0)
    })

    it('reclama con optimismo y despacha eventos exitosamente al handler correspondiente', async () => {
      const mockEvent: OutboxEventRecord = {
        id: 'evt-test-1',
        event_type: 'appointment.created',
        aggregate_type: 'appointment',
        aggregate_id: '00000000-0000-0000-0000-000000000001',
        payload: { petName: 'Toby' },
        status: 'pending',
        retry_count: 0,
        max_retries: 5,
        scheduled_for: new Date(Date.now() - 1000).toISOString(),
        created_at: new Date().toISOString(),
      }

      const handlerSpy = vi.fn().mockResolvedValue(undefined)
      OUTBOX_HANDLERS['appointment.created'] = handlerSpy

      const updates: any[] = []
      const mockAdmin = {
        from: vi.fn((table: string) => {
          if (table !== 'outbox_events') return {}
          return {
            select: vi.fn().mockReturnValue({
            or: vi.fn().mockReturnValue({
              lte: vi.fn().mockReturnValue({
                  order: vi.fn().mockReturnValue({
                    limit: vi.fn().mockResolvedValue({ data: [mockEvent], error: null }),
                  }),
                }),
              }),
            }),
            update: vi.fn((payload: any) => {
              updates.push(payload)
              return {
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    is: vi.fn().mockReturnValue({
                      select: vi.fn().mockReturnValue({
                        maybeSingle: vi.fn().mockResolvedValue({
                          data: { ...mockEvent, status: 'processing' },
                          error: null,
                        }),
                      }),
                    }),
                  }),
                }),
              }
            }),
          }
        }),
      } as any

      const result = await processOutboxEvents({ limit: 5, client: mockAdmin })

      expect(handlerSpy).toHaveBeenCalledTimes(1)
      expect(result.total).toBe(1)
      expect(result.succeeded).toBe(1)
      expect(result.failed).toBe(0)
      expect(result.results[0].success).toBe(true)
    })

    it('aplica reintento con backoff exponencial si el handler falla', async () => {
      const mockEvent: OutboxEventRecord = {
        id: 'evt-test-fail',
        event_type: 'appointment.created',
        aggregate_type: 'appointment',
        aggregate_id: '00000000-0000-0000-0000-000000000001',
        payload: { petName: 'Toby' },
        status: 'pending',
        retry_count: 1,
        max_retries: 5,
        scheduled_for: new Date(Date.now() - 1000).toISOString(),
        created_at: new Date().toISOString(),
      }

      OUTBOX_HANDLERS['appointment.created'] = vi.fn().mockRejectedValue(new Error('SMTP timeout'))

      const updatePayloads: any[] = []
      const mockAdmin = {
        from: vi.fn(() => ({
          select: vi.fn().mockReturnValue({
            or: vi.fn().mockReturnValue({
              lte: vi.fn().mockReturnValue({
                order: vi.fn().mockReturnValue({
                  limit: vi.fn().mockResolvedValue({ data: [mockEvent], error: null }),
                }),
              }),
            }),
          }),
          update: vi.fn((p: any) => {
            updatePayloads.push(p)
            return {
              eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    is: vi.fn().mockReturnValue({
                      select: vi.fn().mockReturnValue({
                        maybeSingle: vi.fn().mockResolvedValue({
                          data: { ...mockEvent, status: 'processing' },
                          error: null,
                        }),
                      }),
                    }),
                  }),
                }),
            }
          }),
        })),
      } as any

      const result = await processOutboxEvents({ limit: 5, client: mockAdmin })

      expect(result.total).toBe(1)
      expect(result.succeeded).toBe(0)
      expect(result.failed).toBe(1)
      expect(result.results[0].error).toBe('SMTP timeout')

      // Verificar que se haya registrado el error y se haya programado el reintento
      const backoffUpdate = updatePayloads.find(p => p.status === 'pending')
      expect(backoffUpdate).toBeDefined()
      expect(backoffUpdate.retry_count).toBe(2)
      expect(backoffUpdate.last_error).toBe('SMTP timeout')
    })

    it('marca status como "failed" cuando se excede max_retries (Dead Letter)', async () => {
      const mockEvent: OutboxEventRecord = {
        id: 'evt-test-deadletter',
        event_type: 'appointment.created',
        aggregate_type: 'appointment',
        aggregate_id: '00000000-0000-0000-0000-000000000001',
        payload: {},
        status: 'pending',
        retry_count: 4,
        max_retries: 5,
        scheduled_for: new Date(Date.now() - 1000).toISOString(),
        created_at: new Date().toISOString(),
      }

      OUTBOX_HANDLERS['appointment.created'] = vi.fn().mockRejectedValue(new Error('Fatal error'))

      const updatePayloads: any[] = []
      const mockAdmin = {
        from: vi.fn(() => ({
          select: vi.fn().mockReturnValue({
            or: vi.fn().mockReturnValue({
              lte: vi.fn().mockReturnValue({
                order: vi.fn().mockReturnValue({
                  limit: vi.fn().mockResolvedValue({ data: [mockEvent], error: null }),
                }),
              }),
            }),
          }),
          update: vi.fn((p: any) => {
            updatePayloads.push(p)
            return {
              eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    is: vi.fn().mockReturnValue({
                      select: vi.fn().mockReturnValue({
                        maybeSingle: vi.fn().mockResolvedValue({
                          data: { ...mockEvent, status: 'processing' },
                          error: null,
                        }),
                      }),
                    }),
                  }),
                }),
            }
          }),
        })),
      } as any

      const result = await processOutboxEvents({ limit: 5, client: mockAdmin })

      expect(result.failed).toBe(1)
      const deadLetterUpdate = updatePayloads.find(p => p.status === 'failed')
      expect(deadLetterUpdate).toBeDefined()
      expect(deadLetterUpdate.retry_count).toBe(5)
    })
  })
})
