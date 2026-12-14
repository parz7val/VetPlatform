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

describe('Workspace Sentinel Persistence and Docking Stability', () => {
  const appointmentId = '4f517594-818f-420c-9bf7-605610aaf843'

  let contextState: any

  beforeEach(() => {
    vi.clearAllMocks()
    document.body.innerHTML = ''
    contextState = {
      isOpen: true,
      isPiP: false,
      isVideoCall: true,
      appointmentId,
      role: 'vet',
      petName: 'Thor',
      dateLabel: 'lunes, 14 de septiembre de 2026',
      tokenData: { provider: 'webrtc', iceServers: [] },
      tokenLoading: false,
      tokenError: null,
      closeCall: vi.fn(),
      setPiP: vi.fn((pipVal: boolean) => {
        contextState.isPiP = pipVal
      }),
    }
    vi.spyOn(VideoCallContextModule, 'useVideoCall').mockImplementation(() => contextState)
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('keeps video docked within 260px cell and never expands to 100vh', async () => {
    // 1. Simulate the persistent sentinel created by ConsultationWorkspaceClient
    const workspaceContainer = document.createElement('div')
    workspaceContainer.id = 'workspace-root'
    workspaceContainer.innerHTML = `
      <div style="display: grid; grid-template-columns: 280px 1fr;">
        <div style="height: 260px; max-height: 280px; contain: strict; overflow: hidden; position: relative;">
          <div id="video-sentinel-${appointmentId}" style="width: 100%; height: 100%; position: relative;"></div>
        </div>
        <div id="clinical-notes">Clinical Notes</div>
      </div>
    `
    document.body.appendChild(workspaceContainer)

    let renderResult: any
    await act(async () => {
      renderResult = render(<FloatingVideoOverlay />)
    })

    const overlayDiv = screen.getByTestId('floating-video-overlay')
    expect(overlayDiv).toBeDefined()

    // Assert: Must be strictly relative and 100% of sentinel cell, never fixed fullscreen
    expect(overlayDiv.style.position).toBe('relative')
    expect(overlayDiv.style.width).toBe('100%')
    expect(overlayDiv.style.height).toBe('100%')
    expect(overlayDiv.style.maxHeight).toBe('100%')
    expect(overlayDiv.style.contain).toBe('strict')

    // Assert: WebRTCRoom must be in compact mode
    const room = screen.getByTestId('webrtc-room')
    expect(room.getAttribute('data-compact')).toBe('true')

    // Assert: The room is mounted inside the 260px container
    const sentinel = document.getElementById(`video-sentinel-${appointmentId}`)
    expect(sentinel?.contains(room)).toBe(true)

    // Assert: The clinical notes area is NOT covered
    const notes = document.getElementById('clinical-notes')
    expect(notes?.parentElement?.contains(overlayDiv)).toBe(true)

    renderResult.unmount()
  })

  it('preserves sentinel in DOM when PiP is toggled and restores docking without remount failure', async () => {
    const sentinel = document.createElement('div')
    sentinel.id = `video-sentinel-${appointmentId}`
    sentinel.style.width = '280px'
    sentinel.style.height = '260px'
    document.body.appendChild(sentinel)

    // Render initially docked
    const { rerender, unmount } = render(<FloatingVideoOverlay />)

    let overlayDiv = screen.getByTestId('floating-video-overlay')
    expect(overlayDiv.style.position).toBe('relative')
    expect(sentinel.contains(overlayDiv)).toBe(true)

    // Toggle PiP mode to true (e.g. user clicks minimize)
    contextState.isPiP = true
    await act(async () => {
      rerender(<FloatingVideoOverlay />)
    })

    overlayDiv = screen.getByTestId('floating-video-overlay')
    // When floating, must have fixed position and max dimension caps
    expect(overlayDiv.style.position).toBe('fixed')
    expect(overlayDiv.style.zIndex).toBe('9999')
    expect(overlayDiv.style.maxWidth).toBe('calc(100vw - 16px)')
    expect(overlayDiv.style.maxHeight).toBe('calc(100dvh - 16px)')

    // Toggle PiP mode back to false (restore to workspace)
    contextState.isPiP = false
    await act(async () => {
      rerender(<FloatingVideoOverlay />)
    })

    overlayDiv = screen.getByTestId('floating-video-overlay')
    // Immediately re-docks into the sentinel without losing position
    expect(overlayDiv.style.position).toBe('relative')
    expect(sentinel.contains(overlayDiv)).toBe(true)

    unmount()
  })
})
