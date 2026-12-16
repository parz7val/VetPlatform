import { describe, it, expect } from 'vitest'
import { getRoomNameFor } from '../video-provider'
import { getVideoCallRoomFor, getVideoCallUrlFor } from '../video-call'

describe('Video Provider & Call Library Helpers', () => {
  it('generates deterministic room name for appointment UUID', () => {
    const apptId = 'c69a712f-9818-444f-94ad-fb5eec3f0099'
    const roomName = getRoomNameFor(apptId)
    expect(roomName).toBe('vetplatform-c69a712f9818444f')
    expect(roomName).toHaveLength(28) // 'vetplatform-' (12) + 16 chars
  })

  it('generates matching room name via video-call wrapper', () => {
    const apptId = 'e2b3c4d5-1234-5678-9abc-def012345678'
    expect(getVideoCallRoomFor(apptId)).toBe(getRoomNameFor(apptId))
  })

  it('generates correct owner video call URL', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://app.example.com'
    const apptId = 'appt-test-123'
    expect(getVideoCallUrlFor(apptId)).toBe('https://app.example.com/owner/appointments/appt-test-123')
  })
})
