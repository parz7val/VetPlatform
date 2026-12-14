/**
 * @vitest-environment jsdom
 */
import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import VideoRoom from '../VideoRoom'

vi.mock('@/hooks/useSpeechRecognition', () => ({
  useSpeechRecognition: () => ({
    state: 'idle',
    resume: vi.fn(),
  }),
}))

vi.mock('@/hooks/useCallSession', () => ({
  useCallSession: () => ({
    sessionStatus: 'idle',
    trackPresence: vi.fn(),
    untrackPresence: vi.fn(),
    ring: vi.fn(),
    accept: vi.fn(),
    end: vi.fn(),
    vetInRoom: false,
    ownerInRoom: false,
  }),
}))

vi.mock('../WebRTCRoom', () => ({
  default: () => <div data-testid="webrtc-room-mock">WebRTC Room Mock</div>,
}))

vi.mock('../JitsiRoom', () => {
  const MockJitsiRoom = ({ onApiReady, onHangup }: any) => {
    React.useEffect(() => {
      onApiReady?.({
        executeCommand: vi.fn(),
        addEventListener: vi.fn(),
        getParticipantsInfo: vi.fn().mockReturnValue([]),
      })
    }, [onApiReady])
    return (
      <div data-testid="jitsi-room-mock">
        Jitsi Room Mock
        <button data-testid="mock-jitsi-hangup" onClick={() => onHangup?.()} />
      </div>
    )
  }
  return {
    default: MockJitsiRoom,
  }
})

vi.mock('../TutorVideoCallView', () => ({
  default: ({ children, petName, jitsiApi }: any) => (
    <div data-testid="tutor-call-view-mock" data-pet={petName} data-has-api={String(!!jitsiApi)}>
      Tutor View Container: {petName}
      {children}
    </div>
  ),
}))

describe('VideoRoom Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    global.fetch = vi.fn()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders join button in default variant', () => {
    render(
      <VideoRoom
        appointmentId="appt-123"
        petName="Max"
        dateLabel="Hoy"
        role="owner"
      />
    )

    expect(screen.getByRole('button', { name: /Unirse a videollamada/i })).toBeDefined()
  })

  it('fetches jitsi token and wraps in TutorVideoCallView for owner role', async () => {
    const mockToken = {
      provider: 'jitsi',
      jitsiServerUrl: 'https://meet.example.com',
      roomName: 'vetplatform-appt-123',
      jwt: 'mock-jwt-token',
    }

    ;(global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => mockToken,
    })

    render(
      <VideoRoom
        appointmentId="appt-123"
        petName="Max"
        dateLabel="Hoy"
        role="owner"
      />
    )

    const btn = screen.getByRole('button', { name: /Unirse a videollamada/i })
    fireEvent.click(btn)

    await waitFor(() => {
      expect(screen.getByTestId('tutor-call-view-mock')).toBeDefined()
      expect(screen.getByTestId('jitsi-room-mock')).toBeDefined()
    })

    const tutorView = screen.getByTestId('tutor-call-view-mock')
    expect(tutorView.getAttribute('data-pet')).toBe('Max')
    await waitFor(() => {
      expect(tutorView.getAttribute('data-has-api')).toBe('true')
    })
  })

  it('renders JitsiRoom directly without TutorVideoCallView for vet role', async () => {
    const mockToken = {
      provider: 'jitsi',
      jitsiServerUrl: 'https://meet.example.com',
      roomName: 'vetplatform-appt-123',
      jwt: 'mock-jwt-token',
    }

    ;(global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => mockToken,
    })

    render(
      <VideoRoom
        appointmentId="appt-123"
        petName="Max"
        dateLabel="Hoy"
        role="vet"
      />
    )

    const btn = screen.getByRole('button', { name: /Videollamada/i })
    fireEvent.click(btn)

    await waitFor(() => {
      expect(screen.getByTestId('jitsi-room-mock')).toBeDefined()
      expect(screen.queryByTestId('tutor-call-view-mock')).toBeNull()
    })
  })

  it('renders WebRTCRoom when token provider is webrtc', async () => {
    const mockToken = {
      provider: 'webrtc',
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    }

    ;(global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => mockToken,
    })

    render(
      <VideoRoom
        appointmentId="appt-123"
        petName="Max"
        dateLabel="Hoy"
        role="owner"
      />
    )

    const btn = screen.getByRole('button', { name: /Unirse a videollamada/i })
    fireEvent.click(btn)

    await waitFor(() => {
      expect(screen.getByTestId('webrtc-room-mock')).toBeDefined()
      expect(screen.queryByTestId('jitsi-room-mock')).toBeNull()
    })
  })
})
