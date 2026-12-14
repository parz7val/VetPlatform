// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import BreedSelect from './BreedSelect'

describe('BreedSelect Component', () => {
  it('renders with species context for dogs', () => {
    const handleChange = vi.fn()
    render(<BreedSelect species="dog" value="" onChange={handleChange} />)

    const trigger = screen.getByRole('combobox')
    fireEvent.click(trigger)

    expect(screen.getByText('Golden Retriever')).toBeInTheDocument()
    expect(screen.getByText('Pastor Alemán')).toBeInTheDocument()
    expect(screen.queryByText('Siamés Moderno')).not.toBeInTheDocument()
  })

  it('renders with species context for cats', () => {
    const handleChange = vi.fn()
    render(<BreedSelect species="cat" value="" onChange={handleChange} />)

    const trigger = screen.getByRole('combobox')
    fireEvent.click(trigger)

    expect(screen.getByText('Siamés Moderno')).toBeInTheDocument()
    expect(screen.queryByText('Golden Retriever')).not.toBeInTheDocument()
  })

  it('selects breed and calls onChange', () => {
    const handleChange = vi.fn()
    render(<BreedSelect species="dog" value="" onChange={handleChange} />)

    const trigger = screen.getByRole('combobox')
    fireEvent.click(trigger)

    const option = screen.getByText('Golden Retriever')
    fireEvent.click(option)

    expect(handleChange).toHaveBeenCalledWith('Golden Retriever')
  })
})
