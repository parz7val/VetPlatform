// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import QuickActionsWidget from './QuickActionsWidget'
import type { DashboardPet } from './PetSummaryWidget'

const pushMock = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
  }),
}))

const mockPets: DashboardPet[] = [
  {
    id: 'pet-1',
    name: 'Thor',
    species: 'dog',
    breed: 'Golden Retriever',
    birth_date: '2023-04-12',
    weight: 31.5,
    gender: 'male',
    neutered: true,
    photo_url: null,
  },
  {
    id: 'pet-2',
    name: 'Lola',
    species: 'cat',
    breed: 'Siamés',
    birth_date: '2024-01-10',
    weight: 4.2,
    gender: 'female',
    neutered: true,
    photo_url: null,
  },
]

describe('QuickActionsWidget', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders all 4 requested action buttons', () => {
    render(<QuickActionsWidget pets={mockPets} />)

    expect(screen.getByText('Documentos')).toBeInTheDocument()
    expect(screen.getByText('Fotos')).toBeInTheDocument()
    expect(screen.getByText('Servicios')).toBeInTheDocument()
    expect(screen.getByText('Home nutrition')).toBeInTheDocument()
  })

  it('redirects to /directorio when clicking "Servicios"', () => {
    render(<QuickActionsWidget pets={mockPets} />)

    fireEvent.click(screen.getByText('Servicios'))
    expect(pushMock).toHaveBeenCalledWith('/directorio')
  })

  describe('with 0 pets', () => {
    it('redirects to /owner/pets/new when clicking pet-dependent actions', () => {
      render(<QuickActionsWidget pets={[]} />)

      fireEvent.click(screen.getByText('Documentos'))
      expect(pushMock).toHaveBeenCalledWith('/owner/pets/new')

      fireEvent.click(screen.getByText('Fotos'))
      expect(pushMock).toHaveBeenCalledWith('/owner/pets/new')

      fireEvent.click(screen.getByText('Home nutrition'))
      expect(pushMock).toHaveBeenCalledWith('/owner/pets/new')
    })
  })

  describe('with 1 pet', () => {
    it('redirects directly to the respective pet tab', () => {
      render(<QuickActionsWidget pets={[mockPets[0]]} />)

      fireEvent.click(screen.getByText('Documentos'))
      expect(pushMock).toHaveBeenCalledWith('/owner/pets/pet-1?tab=docs')

      fireEvent.click(screen.getByText('Fotos'))
      expect(pushMock).toHaveBeenCalledWith('/owner/pets/pet-1?tab=galeria')

      fireEvent.click(screen.getByText('Home nutrition'))
      expect(pushMock).toHaveBeenCalledWith('/owner/pets/pet-1?tab=recetas')
    })
  })

  describe('with multiple pets', () => {
    it('opens PetSelectorModal and redirects on pet selection', () => {
      render(<QuickActionsWidget pets={mockPets} />)

      // Click Documentos -> modal opens
      fireEvent.click(screen.getByText('Documentos'))
      expect(screen.getByText('¿Para cuál mascota?')).toBeInTheDocument()

      // Select Lola (pet-2)
      fireEvent.click(screen.getByText('Lola'))
      expect(pushMock).toHaveBeenCalledWith('/owner/pets/pet-2?tab=docs')

      // Modal is closed after selection
      expect(screen.queryByText('¿Para cuál mascota?')).not.toBeInTheDocument()
    })

    it('navigates to fotos for selected pet', () => {
      render(<QuickActionsWidget pets={mockPets} />)

      fireEvent.click(screen.getByText('Fotos'))
      expect(screen.getByText('¿Para cuál mascota?')).toBeInTheDocument()

      fireEvent.click(screen.getByText('Thor'))
      expect(pushMock).toHaveBeenCalledWith('/owner/pets/pet-1?tab=galeria')
    })

    it('navigates to home nutrition (recetas) for selected pet', () => {
      render(<QuickActionsWidget pets={mockPets} />)

      fireEvent.click(screen.getByText('Home nutrition'))
      expect(screen.getByText('¿Para cuál mascota?')).toBeInTheDocument()

      fireEvent.click(screen.getByText('Thor'))
      expect(pushMock).toHaveBeenCalledWith('/owner/pets/pet-1?tab=recetas')
    })

    it('can close the modal without redirecting', () => {
      render(<QuickActionsWidget pets={mockPets} />)

      fireEvent.click(screen.getByText('Documentos'))
      expect(screen.getByText('¿Para cuál mascota?')).toBeInTheDocument()

      fireEvent.click(screen.getByText('Cancelar'))
      expect(screen.queryByText('¿Para cuál mascota?')).not.toBeInTheDocument()
      expect(pushMock).not.toHaveBeenCalled()
    })
  })
})
