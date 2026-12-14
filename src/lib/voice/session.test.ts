import { describe, it, expect } from 'vitest'
import {
  buildAgentMetadata,
  buildRoomConfigParams,
  buildVideoGrant,
  generateParticipantIdentity,
  generateRoomName,
  generateSessionId,
  toFirstName,
} from './session'
import {
  VOICE_MAX_PARTICIPANTS,
  VOICE_ROOM_DEPARTURE_TIMEOUT_SECONDS,
  VOICE_ROOM_EMPTY_TIMEOUT_SECONDS,
} from './config'

describe('identificadores aleatorios', () => {
  it('genera nombres de sala con prefijo voice_ y suficiente entropía', () => {
    const name = generateRoomName()
    expect(name).toMatch(/^voice_[0-9a-f]{32}$/)
  })

  it('genera identidades con prefijo owner_', () => {
    const id = generateParticipantIdentity()
    expect(id).toMatch(/^owner_[0-9a-f]{24}$/)
  })

  it('genera session ids hex', () => {
    expect(generateSessionId()).toMatch(/^[0-9a-f]{32}$/)
  })

  it('produce valores únicos en llamadas sucesivas', () => {
    const rooms = new Set(Array.from({ length: 50 }, () => generateRoomName()))
    expect(rooms.size).toBe(50)
    const ids = new Set(Array.from({ length: 50 }, () => generateParticipantIdentity()))
    expect(ids.size).toBe(50)
  })
})

describe('buildVideoGrant', () => {
  it('concede mínimo privilegio: audio de micrófono, join a UNA sala, subscribe', () => {
    const grant = buildVideoGrant('voice_abc')
    expect(grant).toEqual({
      room: 'voice_abc',
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
      canPublishSources: ['microphone'],
      canUpdateOwnMetadata: false,
    })
  })

  it('no permite publicar cámara ni pantalla', () => {
    const grant = buildVideoGrant('voice_abc')
    expect(grant.canPublishSources).toEqual(['microphone'])
    expect(grant.canPublishSources).not.toContain('camera')
    expect(grant.canPublishSources).not.toContain('screen_share')
  })
})

describe('buildRoomConfigParams', () => {
  it('fuerza max 2 participantes, timeouts y el agente indicado', () => {
    const params = buildRoomConfigParams({
      roomName: 'voice_abc',
      agentName: 'owner-voice-agent',
      agentMetadata: '{}',
    })
    expect(params).toEqual({
      roomName: 'voice_abc',
      agentName: 'owner-voice-agent',
      maxParticipants: VOICE_MAX_PARTICIPANTS,
      emptyTimeout: VOICE_ROOM_EMPTY_TIMEOUT_SECONDS,
      departureTimeout: VOICE_ROOM_DEPARTURE_TIMEOUT_SECONDS,
      agentMetadata: '{}',
    })
    expect(params.maxParticipants).toBe(2)
  })
})

describe('buildAgentMetadata', () => {
  it('sin contexto de tutor serializa solo lo efímero', () => {
    const meta = JSON.parse(
      buildAgentMetadata({
        sessionId: 'session-123',
      }),
    )
    expect(meta).toEqual({
      sessionId: 'session-123',
      locale: 'es-ES',
      pets: [],
    })
  })

  it('no expone identificadores internos ni con contexto completo', () => {
    const meta = JSON.parse(
      buildAgentMetadata({
        sessionId: 'session-123',
        ownerFirstName: 'Miguel',
        pets: [{ name: 'Toby', species: 'perro' }],
      }),
    )
    expect(meta.ownerProfileId).toBeUndefined()
    expect(meta.ownerId).toBeUndefined()
    expect(meta.userId).toBeUndefined()
    expect(meta.petId).toBeUndefined()
    expect(meta.pets[0].id).toBeUndefined()
  })

  it('incluye nombre de pila y mascotas cuando se aportan', () => {
    const meta = JSON.parse(
      buildAgentMetadata({
        sessionId: 'session-123',
        ownerFirstName: 'Miguel',
        pets: [
          { name: 'Toby', species: 'perro' },
          { name: 'Luna', species: 'gato' },
        ],
      }),
    )
    expect(meta.ownerFirstName).toBe('Miguel')
    expect(meta.pets).toEqual([
      { name: 'Toby', species: 'perro' },
      { name: 'Luna', species: 'gato' },
    ])
  })

  it('descarta campos extra de la mascota que no sean nombre y especie', () => {
    const meta = JSON.parse(
      buildAgentMetadata({
        sessionId: 'session-123',
        pets: [
          // Campos de más que jamás deben viajar al worker del agente.
          { name: 'Toby', species: 'perro', id: 'uuid-1', weight: 12 } as never,
        ],
      }),
    )
    expect(meta.pets).toEqual([{ name: 'Toby', species: 'perro' }])
  })

  it('trunca la lista de mascotas para acotar el tamaño del prompt', () => {
    const pets = Array.from({ length: 12 }, (_, i) => ({
      name: `Mascota${i}`,
      species: 'perro',
    }))
    const meta = JSON.parse(buildAgentMetadata({ sessionId: 'session-123', pets }))
    expect(meta.pets).toHaveLength(8)
  })
})

describe('toFirstName', () => {
  it('extrae el nombre de pila de un nombre completo', () => {
    expect(toFirstName('Miguel Brito Jaizme')).toBe('Miguel')
  })

  it('devuelve undefined para valores vacíos o ausentes', () => {
    expect(toFirstName('')).toBeUndefined()
    expect(toFirstName('   ')).toBeUndefined()
    expect(toFirstName(null)).toBeUndefined()
    expect(toFirstName(undefined)).toBeUndefined()
  })
})
