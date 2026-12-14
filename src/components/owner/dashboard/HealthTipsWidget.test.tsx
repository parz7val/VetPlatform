// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import HealthTipsPetFilter from './HealthTipsPetFilter'
import HealthTipCard from './HealthTipCard'
import HealthTipsWidget from './HealthTipsWidget'
import type { DashboardPet } from './PetSummaryWidget'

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
    photo_url: 'https://images.unsplash.com/photo-1552053831-71594a27632d',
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

describe('HealthTipsPetFilter', () => {
  it('renders all pills including "Todos" and pet names', () => {
    const handleChange = vi.fn()
    render(
      <HealthTipsPetFilter
        pets={mockPets}
        selectedPetId="all"
        onChange={handleChange}
      />
    )

    expect(screen.getByText('Todos')).toBeInTheDocument()
    expect(screen.getByText('Thor')).toBeInTheDocument()
    expect(screen.getByText('Lola')).toBeInTheDocument()
  })

  it('calls onChange when clicking a pet pill', () => {
    const handleChange = vi.fn()
    render(
      <HealthTipsPetFilter
        pets={mockPets}
        selectedPetId="all"
        onChange={handleChange}
      />
    )

    fireEvent.click(screen.getByText('Thor'))
    expect(handleChange).toHaveBeenCalledWith('pet-1')
  })
})

describe('HealthTipCard', () => {
  const mockTip = {
    id: 'higiene',
    title: 'Cepillado anti estrés diario',
    content: 'El cepillado regular previene nudos y estimula la circulación sanguínea de tu mascota.',
  }

  it('renders title, category badge and pet info', () => {
    render(<HealthTipCard tip={mockTip} pet={mockPets[0]} index={0} />)

    expect(screen.getByText('HIGIENE')).toBeInTheDocument()
    expect(screen.getByText('Cepillado anti estrés diario')).toBeInTheDocument()
    expect(screen.getByText('Thor')).toBeInTheDocument()
    expect(screen.getByText('Ver más')).toBeInTheDocument()
  })

  it('toggles expansion when clicking "Ver más"', () => {
    render(<HealthTipCard tip={mockTip} pet={mockPets[0]} index={0} />)

    const btn = screen.getByText('Ver más')
    fireEvent.click(btn)

    expect(screen.getByText('Ver menos')).toBeInTheDocument()
  })
})

describe('HealthTipsWidget', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('fetches and renders tips from API in grid layout', async () => {
    const mockTips = [
      { id: 'higiene', title: 'Cepillado diario', content: 'Cepilla el pelaje regularmente.' },
      { id: 'juego', title: 'Tiempo de juego activo', content: 'Dedica 20 minutos de ejercicio diario.' },
    ]

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ tips: mockTips }),
    } as Response)

    render(<HealthTipsWidget pets={mockPets} />)

    await waitFor(() => {
      expect(screen.getByText('Cepillado diario')).toBeInTheDocument()
      expect(screen.getByText('Tiempo de juego activo')).toBeInTheDocument()
    })
  })
})
