// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react'
import WebRTCRoom, { VideoStream } from '../WebRTCRoom'

// Mock Supabase client
const createMockChannel = () => {
  const ch: any = {
    on: vi.fn().mockReturnThis(),
    subscribe: vi.fn(function (this: any, cb?: (status: string) => void) {
      if (cb) cb('SUBSCRIBED')
      return this
    }),
    send: vi.fn(),
    unsubscribe: vi.fn(),
    untrack: vi.fn(),
    track: vi.fn(),
    presenceState: vi.fn(() => ({})),
  }
  return ch
}

vi.mock('@/lib/supabase/client', () => ({
  createClient: vi.fn(() => ({
    getChannels: vi.fn(() => []),
    channel: vi.fn(() => createMockChannel()),
    removeChannel: vi.fn(),
  })),
  getCleanChannel: vi.fn(() => createMockChannel()),
}))

// Mock navigator.mediaDevices
const mockTrack = {
  kind: 'video',
  stop: vi.fn(),
  enabled: true,
  getSettings: vi.fn(() => ({ deviceId: 'test-device-id' })),
}

const mockAudioTrack = {
  kind: 'audio',
  stop: vi.fn(),
  enabled: true,
  getSettings: vi.fn(() => ({ deviceId: 'test-audio-id' })),
}

const mockMediaStream = {
  getTracks: vi.fn(() => [mockTrack, mockAudioTrack]),
  getVideoTracks: vi.fn(() => [mockTrack]),
  getAudioTracks: vi.fn(() => [mockAudioTrack]),
  addTrack: vi.fn(),
  removeTrack: vi.fn(),
}

describe('VideoStream Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('renders video element and binds stream', () => {
    const playSpy = vi.fn().mockResolvedValue(undefined)
    window.HTMLMediaElement.prototype.play = playSpy

    const { container } = render(
      <VideoStream stream={mockMediaStream as any} muted={true} />
    )

    const videoEl = container.querySelector('video')
    expect(videoEl).toBeDefined()
    expect(videoEl?.muted).toBe(true)
    expect(playSpy).toHaveBeenCalled()
  })

  it('handles autoplay block and shows recovery button', async () => {
    const notAllowedError = new DOMException('The play method is not allowed', 'NotAllowedError')
    const playSpy = vi.fn().mockRejectedValue(notAllowedError)
    window.HTMLMediaElement.prototype.play = playSpy

    render(<VideoStream stream={mockMediaStream as any} muted={false} />)

    // Wait for the rejection to process
    await vi.waitFor(() => {
      expect(screen.getByText(/El navegador requiere interacción para activar el audio/i)).toBeDefined()
    })

    const activateBtn = screen.getByRole('button', { name: /Activar audio y video/i })
    expect(activateBtn).toBeDefined()

    // Clicking the button should retry play
    playSpy.mockResolvedValueOnce(undefined)
    await act(async () => {
      fireEvent.click(activateBtn)
    })

    await vi.waitFor(() => {
      expect(screen.queryByText(/El navegador requiere interacción para activar el audio/i)).toBeNull()
    })
  })

  it('does NOT trigger autoplay block recovery button on AbortError (non-fatal stream swap)', async () => {
    const abortError = new DOMException('The play() request was interrupted by a new load request.', 'AbortError')
    const playSpy = vi.fn().mockRejectedValue(abortError)
    window.HTMLMediaElement.prototype.play = playSpy

    render(<VideoStream stream={mockMediaStream as any} muted={false} />)

    await new Promise(resolve => setTimeout(resolve, 50))
    expect(screen.queryByText(/El navegador requiere interacción para activar el audio/i)).toBeNull()
  })
})

describe('WebRTCRoom Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined)

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({ status: 'in_progress', provider: 'webrtc' }),
    })

    // Mock RTCPeerConnection as a constructible class
    class MockRTCPeerConnection {
      createOffer = vi.fn().mockResolvedValue({ type: 'offer', sdp: 'dummy-sdp' })
      createAnswer = vi.fn().mockResolvedValue({ type: 'answer', sdp: 'dummy-sdp' })
      setLocalDescription = vi.fn().mockResolvedValue(undefined)
      setRemoteDescription = vi.fn().mockResolvedValue(undefined)
      addIceCandidate = vi.fn().mockResolvedValue(undefined)
      addTrack = vi.fn()
      getSenders = vi.fn(() => [])
      close = vi.fn()
      signalingState = 'stable'
      iceConnectionState = 'new'
      onicecandidate: ((e: any) => void) | null = null
      ontrack: ((e: any) => void) | null = null
      oniceconnectionstatechange: ((e: any) => void) | null = null
    }
    global.RTCPeerConnection = MockRTCPeerConnection as any

    class MockMediaStream {
      getTracks = vi.fn(() => [mockTrack, mockAudioTrack])
      getVideoTracks = vi.fn(() => [mockTrack])
      getAudioTracks = vi.fn(() => [mockAudioTrack])
      addTrack = vi.fn()
      removeTrack = vi.fn()
    }
    global.MediaStream = MockMediaStream as any

    // Mock mediaDevices
    Object.defineProperty(global.navigator, 'mediaDevices', {
      value: {
        getUserMedia: vi.fn().mockResolvedValue(mockMediaStream),
        enumerateDevices: vi.fn().mockResolvedValue([
          { kind: 'audioinput', deviceId: 'mic-1', label: 'Default Mic' },
          { kind: 'videoinput', deviceId: 'cam-1', label: 'Default Cam' },
        ]),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
      writable: true,
      configurable: true,
    })
  })

  afterEach(() => {
    cleanup()
  })

  it('renders WebRTCRoom controls and mic/cam buttons', async () => {
    const handleHangup = vi.fn()

    render(
      <WebRTCRoom
        appointmentId="test-appt-123"
        petName="Pelusa"
        role="vet"
        onHangup={handleHangup}
      />
    )

    await vi.waitFor(() => {
      expect(screen.getByTitle(/Mutear micrófono/i)).toBeDefined()
      expect(screen.getByTitle(/Apagar cámara/i)).toBeDefined()
      expect(screen.getByTitle(/Tomar captura clínica/i)).toBeDefined()
    })
  })

  it('renders CallingOverlay when externalSessionStatus is ringing and disableSessionHook is true', async () => {
    const handleHangup = vi.fn()

    render(
      <WebRTCRoom
        appointmentId="test-appt-123"
        petName="Pelusa"
        role="owner"
        onHangup={handleHangup}
        disableSessionHook={true}
        externalSessionStatus="ringing"
      />
    )

    await vi.waitFor(() => {
      expect(screen.getByText(/Llamando\.\.\./i)).toBeDefined()
      expect(screen.getByText(/Cancelar llamada/i)).toBeDefined()
    })
  })

  it('renders rejected overlay when externalSessionStatus is rejected', async () => {
    const handleHangup = vi.fn()

    render(
      <WebRTCRoom
        appointmentId="test-appt-123"
        petName="Pelusa"
        role="owner"
        onHangup={handleHangup}
        disableSessionHook={true}
        externalSessionStatus="rejected"
      />
    )

    await vi.waitFor(() => {
      expect(screen.getByText(/Usuario no disponible/i)).toBeDefined()
      expect(screen.getByText(/Cerrar/i)).toBeDefined()
    })
  })

  it('renders controls in compact mode when compact is true and externalSessionStatus is active', async () => {
    const handleHangup = vi.fn()

    const { container } = render(
      <WebRTCRoom
        appointmentId="test-appt-123"
        petName="Pelusa"
        role="owner"
        compact={true}
        onHangup={handleHangup}
        disableSessionHook={true}
        externalSessionStatus="active"
      />
    )

    await vi.waitFor(() => {
      expect(screen.getByTitle(/Mutear micrófono/i)).toBeDefined()
      expect(screen.getByTitle(/Apagar cámara/i)).toBeDefined()
    })
    expect(container).toBeDefined()
  })
})
