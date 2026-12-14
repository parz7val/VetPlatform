// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import TutorVideoCallView from '../TutorVideoCallView'

describe('TutorVideoCallView Component', () => {
  let mockApi: any

  beforeEach(() => {
    mockApi = {
      listeners: {} as Record<string, ((...args: any[]) => void)[]>,
      addEventListener: vi.fn((event: string, callback: (...args: any[]) => void) => {
        if (!mockApi.listeners[event]) mockApi.listeners[event] = []
        mockApi.listeners[event].push(callback)
      }),
      removeEventListener: vi.fn(),
      executeCommand: vi.fn(),
      getParticipantsInfo: vi.fn().mockReturnValue([{ id: 'vet-1', displayName: 'Dr. Test' }]),
      emit: (event: string, data?: any) => {
        mockApi.listeners[event]?.forEach((cb: (...args: any[]) => void) => cb(data))
      },
    }
  })

  it('renders patient header and controls correctly', () => {
    const handleHangup = vi.fn()

    render(
      <TutorVideoCallView
        petName="Max"
        dateLabel="Lunes, 12 de Mayo · 10:00"
        jitsiApi={mockApi}
        onHangup={handleHangup}
      >
        <div data-testid="jitsi-mock-video">Video Layer</div>
      </TutorVideoCallView>
    )

    expect(screen.getByText(/Consulta · Max/i)).toBeDefined()
    expect(screen.getByText(/Lunes, 12 de Mayo/i)).toBeDefined()
    expect(screen.getByTestId('jitsi-mock-video')).toBeDefined()
    expect(screen.getByTitle(/Voltear Cámara/i)).toBeDefined()
  })

  it('toggles audio, video, and flips camera via Jitsi API', () => {
    const handleHangup = vi.fn()

    render(
      <TutorVideoCallView
        petName="Max"
        jitsiApi={mockApi}
        onHangup={handleHangup}
      >
        <div>Video Layer</div>
      </TutorVideoCallView>
    )

    const micBtn = screen.getByTitle(/Silenciar Micrófono/i)
    fireEvent.click(micBtn)
    expect(mockApi.executeCommand).toHaveBeenCalledWith('toggleAudio')

    const videoBtn = screen.getByTitle(/Apagar Cámara/i)
    fireEvent.click(videoBtn)
    expect(mockApi.executeCommand).toHaveBeenCalledWith('toggleVideo')

    const flipBtn = screen.getByTitle(/Voltear Cámara/i)
    fireEvent.click(flipBtn)
    expect(mockApi.executeCommand).toHaveBeenCalledWith('toggleCamera')
  })

  it('opens chat drawer and sends messages through Jitsi API', () => {
    const handleHangup = vi.fn()

    render(
      <TutorVideoCallView
        petName="Max"
        jitsiApi={mockApi}
        onHangup={handleHangup}
      >
        <div>Video Layer</div>
      </TutorVideoCallView>
    )

    // Open chat
    const chatBtn = screen.getByTitle(/Chat con el Veterinario/i)
    fireEvent.click(chatBtn)

    expect(screen.getByText(/Chat de Consulta/i)).toBeDefined()

    // Type and send message
    const input = screen.getByPlaceholderText(/Escribe un mensaje/i)
    fireEvent.change(input, { target: { value: 'Hola doctor, ¿me escucha?' } })

    fireEvent.submit(input.closest('form')!)

    expect(mockApi.executeCommand).toHaveBeenCalledWith('sendChatMessage', 'Hola doctor, ¿me escucha?', '')
    expect(screen.getByText('Hola doctor, ¿me escucha?')).toBeDefined()
  })

  it('calls onHangup when hangup button is clicked', () => {
    const handleHangup = vi.fn()

    render(
      <TutorVideoCallView
        petName="Max"
        jitsiApi={mockApi}
        onHangup={handleHangup}
      >
        <div>Video Layer</div>
      </TutorVideoCallView>
    )

    const hangupBtn = screen.getByTitle(/Finalizar Consulta/i)
    fireEvent.click(hangupBtn)
    expect(handleHangup).toHaveBeenCalled()
  })
})
