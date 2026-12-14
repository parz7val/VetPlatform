// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import WebRTCRoom from '../WebRTCRoom'
import { RatingModal } from '../RatingModal'
import { VetEndCallModal } from '../VetEndCallModal'
import { WebRTCControlBar } from '../WebRTCControlBar'
import { CallingOverlay } from '../CallingOverlay'
import { VideoCallProvider } from '@/contexts/VideoCallContext'

// ── Mocks de Supabase y Media ──
const createMockChannel = () => ({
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
})

vi.mock('@/lib/supabase/client', () => ({
  createClient: vi.fn(() => ({
    getChannels: vi.fn(() => []),
    channel: vi.fn(() => createMockChannel()),
    removeChannel: vi.fn(),
  })),
  getCleanChannel: vi.fn(() => createMockChannel()),
}))

const mockTrack = {
  kind: 'video',
  stop: vi.fn(),
  enabled: true,
  getSettings: vi.fn(() => ({ deviceId: 'test-cam-id' })),
}

const mockAudioTrack = {
  kind: 'audio',
  stop: vi.fn(),
  enabled: true,
  getSettings: vi.fn(() => ({ deviceId: 'test-mic-id' })),
}

const mockStream = {
  getTracks: vi.fn(() => [mockTrack, mockAudioTrack]),
  getVideoTracks: vi.fn(() => [mockTrack]),
  getAudioTracks: vi.fn(() => [mockAudioTrack]),
  addTrack: vi.fn(),
  removeTrack: vi.fn(),
}

describe('Simulación Integral de Videollamada P2P: Veterinario y Tutor', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined)

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({ status: 'in_progress', provider: 'webrtc' }),
    })

    class MockRTCPeerConnection {
      createOffer = vi.fn().mockResolvedValue({ type: 'offer', sdp: 'dummy-sdp-offer' })
      createAnswer = vi.fn().mockResolvedValue({ type: 'answer', sdp: 'dummy-sdp-answer' })
      setLocalDescription = vi.fn().mockResolvedValue(undefined)
      setRemoteDescription = vi.fn().mockResolvedValue(undefined)
      addIceCandidate = vi.fn().mockResolvedValue(undefined)
      addTrack = vi.fn()
      getSenders = vi.fn(() => [])
      close = vi.fn()
      signalingState = 'stable'
      iceConnectionState = 'connected'
      onicecandidate: ((e: any) => void) | null = null
      ontrack: ((e: any) => void) | null = null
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

    Object.defineProperty(global.navigator, 'mediaDevices', {
      value: {
        getUserMedia: vi.fn().mockResolvedValue(mockStream),
        enumerateDevices: vi.fn().mockResolvedValue([
          { kind: 'audioinput', deviceId: 'mic-1', label: 'Micrófono HD' },
          { kind: 'videoinput', deviceId: 'cam-1', label: 'Cámara Frontal' },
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

  it('Fase 1: Tutor recibe llamada entrante en CallingOverlay y puede responder o cancelar', () => {
    const handleCancel = vi.fn()

    render(<CallingOverlay status="ringing" onCancel={handleCancel} />)

    expect(screen.getByText(/Llamando.../i)).toBeDefined()
    const cancelBtn = screen.getByRole('button', { name: /Cancelar llamada/i })
    fireEvent.click(cancelBtn)
    expect(handleCancel).toHaveBeenCalledTimes(1)
  })

  it('Fase 2: Veterinario entra a la sala, adquiere medios y tiene controles clínicos habilitados', async () => {
    const handleHangup = vi.fn()

    render(
      <VideoCallProvider>
        <WebRTCRoom
          appointmentId="appt-sim-101"
          petName="Kira"
          role="vet"
          onHangup={handleHangup}
        />
      </VideoCallProvider>
    )

    // Esperar a que la cámara y controles estén montados
    await waitFor(() => {
      expect(screen.getByTitle(/Mutear micrófono/i)).toBeDefined()
      expect(screen.getByTitle(/Apagar cámara/i)).toBeDefined()
      expect(screen.getByTitle(/Tomar captura clínica/i)).toBeDefined()
    })

    // Veterinario puede alternar mute de audio y cámara
    const micBtn = screen.getByTitle(/Mutear micrófono/i)
    fireEvent.click(micBtn)

    const camBtn = screen.getByTitle(/Apagar cámara/i)
    fireEvent.click(camBtn)
  })

  it('Fase 3: Barra de controles WebRTCControlBar activa captura clínica al recibir stream remoto del paciente', () => {
    const handleSnapshot = vi.fn()

    render(
      <WebRTCControlBar
        isMicMuted={false}
        isCamOff={false}
        compact={false}
        hideHangup={false}
        snapshotFeedback={false}
        role="vet"
        remoteStream={mockStream as any}
        connectionState="connected"
        audioDevices={[]}
        videoDevices={[]}
        selectedAudioId=""
        selectedVideoId=""
        onMuteMic={vi.fn()}
        onToggleCamera={vi.fn()}
        onSnapshot={handleSnapshot}
        onSetAudioDevice={vi.fn()}
        onSetVideoDevice={vi.fn()}
        onHangup={vi.fn()}
      />
    )

    const snapshotBtn = screen.getByTitle(/Tomar captura clínica del paciente/i)
    expect(snapshotBtn).toBeDefined()
    expect((snapshotBtn as HTMLButtonElement).disabled).toBe(false)

    fireEvent.click(snapshotBtn)
    expect(handleSnapshot).toHaveBeenCalledTimes(1)
  })

  it('Fase 4: Veterinario finaliza la consulta a través de VetEndCallModal y Tutor califica en RatingModal', async () => {
    const handleVetHangup = vi.fn()
    const handleTutorDone = vi.fn()

    // 1. Veterinario abre modal de confirmación de fin de llamada antes de tiempo
    const { unmount: unmountVet } = render(
      <VetEndCallModal
        timeExpired={false}
        remainingSeconds={300}
        serviceDurationMinutes={30}
        onCancel={vi.fn()}
        onConfirm={handleVetHangup}
      />
    )

    expect(screen.getByText(/¿Finalizar consulta anticipadamente\?/i)).toBeDefined()
    const confirmHangupBtn = screen.getByRole('button', { name: /Sí, cortar sin cobro/i })
    fireEvent.click(confirmHangupBtn)
    expect(handleVetHangup).toHaveBeenCalledTimes(1)
    unmountVet()

    // 2. Al colgar la llamada, el tutor califica la sesión en RatingModal
    render(
      <RatingModal
        appointmentId="appt-sim-101"
        petName="Kira"
        onDone={handleTutorDone}
      />
    )

    expect(screen.getByText(/¿Cómo fue la videollamada\?/i)).toBeDefined()
    expect(screen.getByText(/Kira/i)).toBeDefined()

    // El tutor califica con estrellas
    const starButtons = screen.getAllByRole('button').filter(b => b.querySelector('svg'))
    if (starButtons.length >= 5) {
      fireEvent.click(starButtons[4])
    }

    // Ingresar comentario de feedback
    const textarea = screen.getByPlaceholderText(/Cuéntanos más/i)
    fireEvent.change(textarea, { target: { value: 'Excelente diagnóstico para Kira, muy profesional el doctor.' } })

    // Enviar calificación
    const submitBtn = screen.getByRole('button', { name: /Enviar calificación/i })
    fireEvent.click(submitBtn)

    // Verificar pantalla de agradecimiento
    await waitFor(() => {
      expect(screen.getByText(/¡Gracias por tu opinión!/i)).toBeDefined()
    })

    // Esperar cierre automático del modal tras feedback
    await waitFor(() => {
      expect(handleTutorDone).toHaveBeenCalledTimes(1)
    }, { timeout: 2500 })
  })
})
