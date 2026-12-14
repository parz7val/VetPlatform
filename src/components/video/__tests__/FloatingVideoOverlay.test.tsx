/**
 * @vitest-environment jsdom
 */
import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import FloatingVideoOverlay from '../FloatingVideoOverlay'
import * as VideoCallContextModule from '@/contexts/VideoCallContext'

vi.mock('@/hooks/useSpeechRecognition', () => ({
  useSpeechRecognition: () => ({
    state: 'idle',
    resume: vi.fn(),
  }),
}))

vi.mock('../WebRTCRoom', () => ({
  default: ({ compact }: { compact?: boolean }) => (
    <div data-testid="webrtc-room" data-compact={String(compact)}>
      WebRTC Room Mock
    </div>
  ),
}))

vi.mock('../JitsiRoom', () => ({
  default: ({ compact }: { compact?: boolean }) => (
    <div data-testid="jitsi-room" data-compact={String(compact)}>
      Jitsi Room Mock
    </div>
  ),
}))

describe('FloatingVideoOverlay Docking and Viewport Guardrails', () => {
  const defaultContext: any = {
    isOpen: true,
    isPiP: false,
    isVideoCall: true,
    appointmentId: 'appt-123',
    role: 'vet',
    petName: 'Thor',
    dateLabel: 'Hoy',
    tokenData: { provider: 'webrtc', iceServers: [] },
    tokenLoading: false,
    tokenError: null,
    closeCall: vi.fn(),
    setPiP: vi.fn(),
  }

  beforeEach(() => {
    vi.clearAllMocks()
    document.body.innerHTML = ''
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('docks inside #video-sentinel when present in DOM', async () => {
    const sentinel = document.createElement('div')
    sentinel.id = 'video-sentinel-appt-123'
    sentinel.style.width = '300px'
    sentinel.style.height = '260px'
    document.body.appendChild(sentinel)

    vi.spyOn(VideoCallContextModule, 'useVideoCall').mockReturnValue(defaultContext)

    let renderResult: any
    await act(async () => {
      renderResult = render(<FloatingVideoOverlay />)
    })

    const overlayDiv = screen.getByTestId('floating-video-overlay')
    expect(overlayDiv).toBeDefined()
    expect(overlayDiv.style.position).toBe('relative')
    expect(overlayDiv.style.width).toBe('100%')
    expect(overlayDiv.style.height).toBe('100%')

    const room = screen.getByTestId('webrtc-room')
    expect(room.getAttribute('data-compact')).toBe('true')
    expect(sentinel.contains(room)).toBe(true)

    // Floating header must NOT be rendered when docked
    expect(document.querySelector('.fvo-header')).toBeNull()

    renderResult.unmount()
  })

  it('falls back to fixed floating PiP when sentinel is absent, NEVER relative on document.body', async () => {
    vi.spyOn(VideoCallContextModule, 'useVideoCall').mockReturnValue(defaultContext)

    let renderResult: any
    await act(async () => {
      renderResult = render(<FloatingVideoOverlay />)
    })

    const overlayDiv = screen.getByTestId('floating-video-overlay')
    expect(overlayDiv).toBeDefined()

    // Must be fixed floating, NEVER relative
    expect(overlayDiv.style.position).toBe('fixed')
    expect(overlayDiv.style.zIndex).toBe('9999')

    // Floating header must NOT be present
    expect(document.querySelector('.fvo-header')).toBeNull()

    renderResult.unmount()
  })

  it('switches to fixed floating PiP when isPiP is true even if sentinel exists in DOM', async () => {
    const sentinel = document.createElement('div')
    sentinel.id = 'video-sentinel-appt-123'
    document.body.appendChild(sentinel)

    vi.spyOn(VideoCallContextModule, 'useVideoCall').mockReturnValue({
      ...defaultContext,
      isPiP: true,
    })

    let renderResult: any
    await act(async () => {
      renderResult = render(<FloatingVideoOverlay />)
    })

    const overlayDiv = screen.getByTestId('floating-video-overlay')
    expect(overlayDiv).toBeDefined()

    // When in PiP mode, must NOT dock inside sentinel
    const room = screen.getByTestId('webrtc-room')
    expect(sentinel.contains(room)).toBe(false)
    expect(overlayDiv.style.position).toBe('fixed')
    expect(document.querySelector('.fvo-header')).toBeNull()

    renderResult.unmount()
  })
})
