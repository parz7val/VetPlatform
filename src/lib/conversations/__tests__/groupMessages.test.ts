import { describe, it, expect } from 'vitest'
import { groupMessages, type GroupableMessage } from '../groupMessages'
import { SYSTEM_MESSAGE_PREFIX } from '../system-messages'

describe('groupMessages — Burst Separation & Temporal Ordering (SEC-04 & SEC-06)', () => {
  it('separates system messages and human messages from the same sender into distinct bursts (SEC-04)', () => {
    const messages: GroupableMessage[] = [
      {
        id: 'm1',
        sender_profile_id: 'vet-1',
        body: `${SYSTEM_MESSAGE_PREFIX}Tu cita ha sido confirmada.`,
        created_at: '2026-09-20T10:00:00.000Z',
        profiles: { full_name: 'Dra. Gómez' },
      },
      {
        id: 'm2',
        sender_profile_id: 'vet-1',
        body: 'Hola, te espero en la consulta.',
        created_at: '2026-09-20T10:01:00.000Z',
        profiles: { full_name: 'Dra. Gómez' },
      },
    ]

    const days = groupMessages(messages, 'owner-1')
    expect(days).toHaveLength(1)
    expect(days[0].bursts).toHaveLength(2)
    expect(days[0].bursts[0].isSystem).toBe(true)
    expect(days[0].bursts[1].isSystem).toBe(false)
  })

  it('does not merge messages with negative time delta (out-of-order timestamps) into same burst (SEC-06)', () => {
    const messages: GroupableMessage[] = [
      {
        id: 'm1',
        sender_profile_id: 'owner-1',
        body: 'Mensaje de las 14:00',
        created_at: '2026-09-20T14:00:00.000Z',
        profiles: { full_name: 'Tutor' },
      },
      {
        id: 'm2',
        sender_profile_id: 'owner-1',
        body: 'Mensaje desordenado de las 10:00',
        created_at: '2026-09-20T10:00:00.000Z',
        profiles: { full_name: 'Tutor' },
      },
    ]

    const days = groupMessages(messages, 'owner-1')
    expect(days).toHaveLength(1)
    expect(days[0].bursts).toHaveLength(2)
  })
})
