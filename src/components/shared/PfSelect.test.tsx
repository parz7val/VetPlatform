// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { VpSelect } from './VpSelect'

describe('VpSelect Component', () => {
  const defaultOptions = [
    { value: 'dog', label: 'Perro', description: 'Canis lupus' },
    { value: 'cat', label: 'Gato' },
    { value: 'bird', label: 'Ave', disabled: true },
  ]

  it('renders with placeholder when no value is selected', () => {
    render(<VpSelect options={defaultOptions} placeholder="Selecciona una especie" />)
    expect(screen.getByText('Selecciona una especie')).toBeInTheDocument()
  })

  it('renders selected option label when controlled value is provided', () => {
    render(<VpSelect value="dog" options={defaultOptions} />)
    expect(screen.getByText('Perro')).toBeInTheDocument()
  })

  it('opens dropdown list on click and selects option', () => {
    const handleChange = vi.fn()
    render(<VpSelect value="" onChange={handleChange} options={defaultOptions} />)

    const trigger = screen.getByRole('combobox')
    fireEvent.click(trigger)

    const catOption = screen.getByText('Gato')
    expect(catOption).toBeInTheDocument()

    fireEvent.click(catOption)
    expect(handleChange).toHaveBeenCalledWith('cat')
  })

  it('does not select disabled options', () => {
    const handleChange = vi.fn()
    render(<VpSelect value="" onChange={handleChange} options={defaultOptions} />)

    const trigger = screen.getByRole('combobox')
    fireEvent.click(trigger)

    const birdOption = screen.getByText('Ave')
    fireEvent.click(birdOption)
    expect(handleChange).not.toHaveBeenCalled()
  })

  it('supports search query filter when searchable is true', () => {
    render(<VpSelect options={defaultOptions} searchable />)

    const trigger = screen.getByRole('combobox')
    fireEvent.click(trigger)

    const searchInput = screen.getByPlaceholderText('Buscar…')
    expect(searchInput).toBeInTheDocument()

    fireEvent.change(searchInput, { target: { value: 'Gato' } })
    expect(screen.getByText('Gato')).toBeInTheDocument()
    expect(screen.queryByText('Perro')).not.toBeInTheDocument()
  })

  it('clears selection when clear button is clicked', () => {
    const handleChange = vi.fn()
    render(<VpSelect value="dog" onChange={handleChange} options={defaultOptions} clearable />)

    const clearBtn = screen.getByTitle('Limpiar')
    fireEvent.click(clearBtn)

    expect(handleChange).toHaveBeenCalledWith('')
  })

  it('supports variants (outline, filled, ghost, pill)', () => {
    const { rerender } = render(<VpSelect options={defaultOptions} variant="pill" />)
    expect(screen.getByRole('combobox')).toHaveClass('rounded-full')

    rerender(<VpSelect options={defaultOptions} variant="ghost" />)
    expect(screen.getByRole('combobox')).toHaveClass('bg-transparent')
  })

  it('displays error message when error prop is a string', () => {
    render(<VpSelect options={defaultOptions} error="Campo obligatorio" />)
    expect(screen.getByText('Campo obligatorio')).toBeInTheDocument()
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-invalid', 'true')
  })
})
