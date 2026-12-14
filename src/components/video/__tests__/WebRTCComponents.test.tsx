// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import React from 'react'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { CallingOverlay } from '../CallingOverlay'
import { RatingModal } from '../RatingModal'
import { VetEndCallModal } from '../VetEndCallModal'
import { WebRTCControlBar } from '../WebRTCControlBar'
import { WebRTCVideoArea } from '../WebRTCVideoArea'

describe('CallingOverlay Component', () => {
  afterEach(cleanup)

  it('renders ringing state with cancel button', () => {
    const handleCancel = vi.fn()
    render(<CallingOverlay status="ringing" onCancel={handleCancel} />)

    expect(screen.getByText(/Llamando.../i)).toBeDefined()
    const cancelBtn = screen.getByRole('button', { name: /Cancelar llamada/i })
    fireEvent.click(cancelBtn)
    expect(handleCancel).toHaveBeenCalledTimes(1)
  })

  it('renders rejected state with close button', () => {
    const handleCancel = vi.fn()
    render(<CallingOverlay status="rejected" onCancel={handleCancel} />)

    expect(screen.getByText(/Usuario no disponible/i)).toBeDefined()
    const closeBtn = screen.getByRole('button', { name: /Cerrar/i })
    fireEvent.click(closeBtn)
    expect(handleCancel).toHaveBeenCalledTimes(1)
  })
})

describe('RatingModal Component', () => {
  afterEach(cleanup)

  it('renders rating prompt and allows skipping', () => {
    const handleDone = vi.fn()
    render(
      <RatingModal
        appointmentId="appt-123"
        petName="Pelusa"
        onDone={handleDone}
      />
    )

    expect(screen.getByText(/¿Cómo fue la videollamada\?/i)).toBeDefined()
    expect(screen.getByText(/Pelusa/i)).toBeDefined()

    const skipBtn = screen.getByRole('button', { name: /Omitir/i })
    fireEvent.click(skipBtn)
    expect(handleDone).toHaveBeenCalledTimes(1)
  })
})

describe('VetEndCallModal Component', () => {
  afterEach(cleanup)

  it('renders expired notice when timeExpired is true', () => {
    const handleCancel = vi.fn()
    const handleConfirm = vi.fn()

    render(
      <VetEndCallModal
        timeExpired={true}
        remainingSeconds={0}
        serviceDurationMinutes={30}
        onCancel={handleCancel}
        onConfirm={handleConfirm}
      />
    )

    expect(screen.getByText(/¿Finalizar consulta virtual\?/i)).toBeDefined()
    const confirmBtn = screen.getByRole('button', { name: /Sí, finalizar/i })
    fireEvent.click(confirmBtn)
    expect(handleConfirm).toHaveBeenCalledTimes(1)
  })

  it('renders early termination warning when timeExpired is false', () => {
    const handleCancel = vi.fn()
    const handleConfirm = vi.fn()

    render(
      <VetEndCallModal
        timeExpired={false}
        remainingSeconds={300}
        serviceDurationMinutes={30}
        onCancel={handleCancel}
        onConfirm={handleConfirm}
      />
    )

    expect(screen.getByText(/¿Finalizar consulta anticipadamente\?/i)).toBeDefined()
    const cancelBtn = screen.getByRole('button', { name: /Volver a la llamada/i })
    fireEvent.click(cancelBtn)
    expect(handleCancel).toHaveBeenCalledTimes(1)
  })
})

describe('WebRTCControlBar Component', () => {
  afterEach(cleanup)

  it('fires mute, camera, snapshot and hangup handlers', () => {
    const onMuteMic = vi.fn()
    const onToggleCamera = vi.fn()
    const onSnapshot = vi.fn()
    const onSetAudioDevice = vi.fn().mockResolvedValue(undefined)
    const onSetVideoDevice = vi.fn().mockResolvedValue(undefined)
    const onHangup = vi.fn()

    render(
      <WebRTCControlBar
        isMicMuted={false}
        isCamOff={false}
        compact={false}
        hideHangup={false}
        role="vet"
        remoteStream={{} as any}
        connectionState="connected"
        snapshotFeedback={false}
        audioDevices={[]}
        videoDevices={[]}
        selectedAudioId=""
        selectedVideoId=""
        onMuteMic={onMuteMic}
        onToggleCamera={onToggleCamera}
        onSnapshot={onSnapshot}
        onSetAudioDevice={onSetAudioDevice}
        onSetVideoDevice={onSetVideoDevice}
        onHangup={onHangup}
      />
    )

    fireEvent.click(screen.getByTitle(/Mutear micrófono/i))
    expect(onMuteMic).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByTitle(/Apagar cámara/i))
    expect(onToggleCamera).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByTitle(/Tomar captura clínica/i))
    expect(onSnapshot).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByTitle(/Finalizar llamada/i))
    expect(onHangup).toHaveBeenCalledTimes(1)
  })

  it('respects hideHangup prop', () => {
    render(
      <WebRTCControlBar
        isMicMuted={false}
        isCamOff={false}
        compact={false}
        hideHangup={true}
        role="vet"
        remoteStream={null}
        connectionState={null}
        snapshotFeedback={false}
        audioDevices={[]}
        videoDevices={[]}
        selectedAudioId=""
        selectedVideoId=""
        onMuteMic={vi.fn()}
        onToggleCamera={vi.fn()}
        onSnapshot={vi.fn()}
        onSetAudioDevice={vi.fn().mockResolvedValue(undefined)}
        onSetVideoDevice={vi.fn().mockResolvedValue(undefined)}
        onHangup={vi.fn()}
      />
    )

    expect(screen.queryByTitle(/Finalizar llamada/i)).toBeNull()
  })
})

describe('WebRTCVideoArea Component', () => {
  afterEach(cleanup)

  it('renders permission prompt state and handles requestPermissions', () => {
    const onRequestPermissions = vi.fn()
    const onClose = vi.fn()
    const dummyRef = { current: null }

    render(
      <WebRTCVideoArea
        remoteStream={null}
        localStream={null}
        connectionState={null}
        permissionState="prompt"
        error={null}
        isCamOff={false}
        compact={false}
        realtimeStatus="SUBSCRIBED"
        snapshotFlash={false}
        snapshotFeedback={false}
        remoteVideoRef={dummyRef}
        onRequestPermissions={onRequestPermissions}
        onClose={onClose}
      />
    )

    expect(screen.getByText(/Permisos de Cámara y Micrófono/i)).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }))
    expect(onRequestPermissions).toHaveBeenCalledTimes(1)
  })

  it('renders error state and handles close', () => {
    const onRequestPermissions = vi.fn()
    const onClose = vi.fn()
    const dummyRef = { current: null }

    render(
      <WebRTCVideoArea
        remoteStream={null}
        localStream={null}
        connectionState={null}
        permissionState="denied"
        error="PERMISSION_DENIED"
        isCamOff={false}
        compact={false}
        realtimeStatus="SUBSCRIBED"
        snapshotFlash={false}
        snapshotFeedback={false}
        remoteVideoRef={dummyRef}
        onRequestPermissions={onRequestPermissions}
        onClose={onClose}
      />
    )

    expect(screen.getByText(/Error de Acceso a Medios/i)).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /Cerrar/i }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
