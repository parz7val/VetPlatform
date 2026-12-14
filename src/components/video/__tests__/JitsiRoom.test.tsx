// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, screen, cleanup, act } from '@testing-library/react'
import JitsiRoom from '../JitsiRoom'

class MockJitsiExternalAPI {
  options: any
  domain: string
  listeners: Record<string, ((...args: any[]) => void)[]> = {}
  disposed = false
  iframe: HTMLElement

  constructor(domain: string, options: any) {
    this.domain = domain
    this.options = options
    this.iframe = document.createElement('iframe')
    if (options.parentNode) {
      options.parentNode.appendChild(this.iframe)
    }
  }

  addEventListener(event: string, callback: (...args: any[]) => void) {
    if (!this.listeners[event]) this.listeners[event] = []
    this.listeners[event].push(callback)
  }

  removeEventListener(event: string, callback: (...args: any[]) => void) {
    if (this.listeners[event]) {
      this.listeners[event] = this.listeners[event].filter(cb => cb !== callback)
    }
  }

  emit(event: string, data?: any) {
    this.listeners[event]?.forEach(cb => cb(data))
  }

  executeCommand = vi.fn()
  getIFrame() { return this.iframe }
  dispose() { this.disposed = true }
}

describe('JitsiRoom Component', () => {
  let appendChildSpy: any

  beforeEach(() => {
    vi.clearAllMocks()
    window.JitsiMeetExternalAPI = MockJitsiExternalAPI

    appendChildSpy = vi.spyOn(document.body, 'appendChild').mockImplementation((node) => {
      if (node.nodeName === 'SCRIPT') {
        const script = node as HTMLScriptElement
        window.JitsiMeetExternalAPI = MockJitsiExternalAPI
        setTimeout(() => {
          if (typeof script.onload === 'function') {
            script.onload(new Event('load') as any)
          }
          script.dispatchEvent(new Event('load'))
        }, 10)
      }
      return Node.prototype.appendChild.call(document.body, node)
    })
  })

  afterEach(() => {
    cleanup()
    appendChildSpy?.mockRestore()
    document.querySelectorAll('script').forEach(s => s.remove())
    delete (window as any).JitsiMeetExternalAPI
  })

  it('renders container and loads iframe successfully', async () => {
    const handleHangup = vi.fn()
    const handleReady = vi.fn()

    const { container } = render(
      <JitsiRoom
        jitsiServerUrl="https://meet.example.com"
        roomName="vetplatform-testroom123"
        role="owner"
        petName="Max"
        onHangup={handleHangup}
        onApiReady={handleReady}
      />
    )

    expect(container).toBeDefined()
    await vi.waitFor(() => {
      expect(handleReady).toHaveBeenCalled()
    })
  })

  it('handles permission error notification', async () => {
    let mockApiInstance: any = null
    const handleHangup = vi.fn()

    render(
      <JitsiRoom
        jitsiServerUrl="https://meet.example.com"
        roomName="vetplatform-testroom123"
        role="vet"
        petName="Max"
        onHangup={handleHangup}
        onApiReady={(api) => { mockApiInstance = api }}
      />
    )

    await vi.waitFor(() => {
      expect(mockApiInstance).not.toBeNull()
    })

    act(() => {
      mockApiInstance.emit('cameraError', { error: 'NotAllowedError' })
    })

    expect(screen.getByText(/No se pudo acceder a tu cámara/i)).toBeDefined()
  })

  it('handles talking while muted notification', async () => {
    let mockApiInstance: any = null
    const handleHangup = vi.fn()

    render(
      <JitsiRoom
        jitsiServerUrl="https://meet.example.com"
        roomName="vetplatform-testroom123"
        role="vet"
        petName="Max"
        onHangup={handleHangup}
        onApiReady={(api) => { mockApiInstance = api }}
      />
    )

    await vi.waitFor(() => {
      expect(mockApiInstance).not.toBeNull()
    })

    act(() => {
      mockApiInstance.emit('talkingWhileMutedNotification')
    })

    expect(screen.getByText(/Estás hablando pero tu micrófono está silenciado/i)).toBeDefined()
  })

  it('renders correct server tier indicator badge for vet role', async () => {
    const handleHangup = vi.fn()

    const { rerender } = render(
      <JitsiRoom
        jitsiServerUrl="https://meet.example.com"
        roomName="vetplatform-testroom123"
        role="vet"
        petName="Max"
        onHangup={handleHangup}
      />
    )

    expect(screen.getByText(/Servidor Local/i)).toBeDefined()

    rerender(
      <JitsiRoom
        jitsiServerUrl="https://8x8.vc"
        roomName="vpaas-magic-cookie-123/vetplatform-testroom123"
        role="vet"
        petName="Max"
        onHangup={handleHangup}
      />
    )

    expect(screen.getByText(/Servidor Rápido/i)).toBeDefined()
  })
})
