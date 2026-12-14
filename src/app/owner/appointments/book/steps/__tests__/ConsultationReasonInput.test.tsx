// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import '@testing-library/jest-dom'
import { ConsultationReasonInput } from '../ConsultationReasonInput'

describe('ConsultationReasonInput Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders textarea with customized pet placeholder and character counter', () => {
    render(
      <ConsultationReasonInput
        value=""
        onChange={vi.fn()}
        petName="Max"
      />
    )

    const textarea = screen.getByPlaceholderText(/Describe qué le ocurre a Max/i)
    expect(textarea).toBeInTheDocument()
    expect(screen.getByText('0/500 caracteres')).toBeInTheDocument()
  })

  it('triggers onChange when user types in the textarea', () => {
    const handleChange = vi.fn()
    render(
      <ConsultationReasonInput
        value=""
        onChange={handleChange}
        petName="Max"
      />
    )

    const textarea = screen.getByPlaceholderText(/Describe qué le ocurre a Max/i)
    fireEvent.change(textarea, { target: { value: 'Tiene vómitos desde anoche' } })

    expect(handleChange).toHaveBeenCalledWith('Tiene vómitos desde anoche')
  })

  it('applies quick suggestion when clicked', () => {
    const handleChange = vi.fn()
    render(
      <ConsultationReasonInput
        value=""
        onChange={handleChange}
        petName="Max"
      />
    )

    const suggestionBtn = screen.getByText('Chequeo general preventivo')
    fireEvent.click(suggestionBtn)

    expect(handleChange).toHaveBeenCalledWith('Chequeo general preventivo')
  })

  it('appends quick suggestion if textarea already contains text', () => {
    const handleChange = vi.fn()
    render(
      <ConsultationReasonInput
        value="Tiene dolor en la pata"
        onChange={handleChange}
        petName="Max"
      />
    )

    const suggestionBtn = screen.getByText('Cojera o molestia al caminar')
    fireEvent.click(suggestionBtn)

    expect(handleChange).toHaveBeenCalledWith('Tiene dolor en la pata, cojera o molestia al caminar')
  })

  it('clears text when clear button is clicked', () => {
    const handleChange = vi.fn()
    render(
      <ConsultationReasonInput
        value="Texto para borrar"
        onChange={handleChange}
        petName="Max"
      />
    )

    const clearBtn = screen.getByTitle('Borrar texto')
    expect(clearBtn).toBeInTheDocument()
    fireEvent.click(clearBtn)

    expect(handleChange).toHaveBeenCalledWith('')
  })

  describe('Voice Dictation (Web Speech API)', () => {
    let mockInstance: any

    beforeEach(() => {
      mockInstance = {
        continuous: false,
        interimResults: false,
        lang: '',
        onstart: null,
        onresult: null,
        onerror: null,
        onend: null,
        start: vi.fn().mockImplementation(function (this: any) {
          if (this.onstart) this.onstart()
        }),
        stop: vi.fn().mockImplementation(function (this: any) {
          if (this.onend) this.onend()
        }),
      }

      function MockSpeechRecognition(this: any) {
        return mockInstance
      }

      ;(window as any).SpeechRecognition = MockSpeechRecognition
      ;(window as any).webkitSpeechRecognition = MockSpeechRecognition
    })

    it('starts listening and updates button text to "Detener"', () => {
      render(
        <ConsultationReasonInput
          value=""
          onChange={vi.fn()}
          petName="Max"
        />
      )

      const micBtn = screen.getByRole('button', { name: /Dictar por voz/i })
      fireEvent.click(micBtn)

      expect(mockInstance.start).toHaveBeenCalled()
      expect(screen.getByRole('button', { name: /Detener/i })).toBeInTheDocument()
      expect(screen.getByText(/Escuchando tu voz/i)).toBeInTheDocument()
    })

    it('transcribes speech and calls onChange with formatted text', () => {
      const handleChange = vi.fn()
      render(
        <ConsultationReasonInput
          value="Tiene fiebre."
          onChange={handleChange}
          petName="Max"
        />
      )

      const micBtn = screen.getByRole('button', { name: /Dictar por voz/i })
      fireEvent.click(micBtn)

      // Simulate speech result
      mockInstance.onresult({
        results: [
          [{ transcript: 'y no quiere comer nada' }],
        ],
      })

      expect(handleChange).toHaveBeenCalledWith('Tiene fiebre. y no quiere comer nada')
    })

    it('displays error message when microphone permission is denied', () => {
      render(
        <ConsultationReasonInput
          value=""
          onChange={vi.fn()}
          petName="Max"
        />
      )

      const micBtn = screen.getByRole('button', { name: /Dictar por voz/i })
      fireEvent.click(micBtn)

      act(() => {
        mockInstance.onerror({ error: 'not-allowed' })
      })

      expect(screen.getByText(/Permiso de micrófono denegado/i)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Dictar por voz/i })).toBeInTheDocument()
    })

    it('stops listening when clicking Detener', () => {
      render(
        <ConsultationReasonInput
          value=""
          onChange={vi.fn()}
          petName="Max"
        />
      )

      const micBtn = screen.getByRole('button', { name: /Dictar por voz/i })
      fireEvent.click(micBtn)

      const stopBtn = screen.getByRole('button', { name: /Detener/i })
      fireEvent.click(stopBtn)

      expect(mockInstance.stop).toHaveBeenCalled()
      expect(screen.getByRole('button', { name: /Dictar por voz/i })).toBeInTheDocument()
    })
  })
})
