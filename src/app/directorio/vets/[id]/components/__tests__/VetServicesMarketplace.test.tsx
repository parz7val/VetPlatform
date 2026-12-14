// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import VetServicesMarketplace from '../VetServicesMarketplace'
import type { EnrichedMedicalService } from '../marketplace/types'

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
}))

const mockServices: EnrichedMedicalService[] = [
  {
    id: 'srv-1',
    name: 'Consulta General Canina',
    description: 'Revisión exhaustiva preventiva para caninos.',
    price: 35,
    duration_minutes: 30,
    modality: 'presencial',
    clinical_category: 'consulta',
    is_bundleable: true,
  },
  {
    id: 'srv-2',
    name: 'Vacunación Polivalente',
    description: 'Vacuna anual obligatoria.',
    price: 25,
    duration_minutes: 20,
    modality: 'ambas',
    clinical_category: 'preventiva',
    is_bundleable: true,
  },
]

const mockMetrics = {
  'srv-1': { average: 4.9, count: 18 },
  'srv-2': { average: 5.0, count: 24 },
}

describe('VetServicesMarketplace (Modularized)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders services catalog, search bar, and service cards', () => {
    const onSelectService = vi.fn()
    render(
      <VetServicesMarketplace
        vetId="vet-123"
        vetName="Dra. Valentina Torres"
        services={mockServices}
        servicesMetrics={mockMetrics}
        onSelectService={onSelectService}
      />
    )

    expect(screen.getByPlaceholderText('Buscar en los servicios de Dra. Valentina Torres...')).toBeDefined()
    expect(screen.getAllByText('Consulta General Canina').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Vacunación Polivalente').length).toBeGreaterThan(0)
    expect(screen.getByText(/Mostrando/)).toBeDefined()
  })

  it('filters services when typing in search input', () => {
    const onSelectService = vi.fn()
    render(
      <VetServicesMarketplace
        vetId="vet-123"
        vetName="Dra. Valentina Torres"
        services={mockServices}
        servicesMetrics={mockMetrics}
        onSelectService={onSelectService}
      />
    )

    const searchInput = screen.getByPlaceholderText('Buscar en los servicios de Dra. Valentina Torres...')
    fireEvent.change(searchInput, { target: { value: 'Vacuna' } })

    expect(screen.getByText('Vacunación Polivalente')).toBeDefined()
    expect(screen.queryByText('Consulta General Canina')).toBeNull()
  })

  it('calls onSelectService when clicking on a service card', () => {
    const onSelectService = vi.fn()
    render(
      <VetServicesMarketplace
        vetId="vet-123"
        vetName="Dra. Valentina Torres"
        services={mockServices}
        servicesMetrics={mockMetrics}
        onSelectService={onSelectService}
      />
    )

    // Filter to isolate the card
    const searchInput = screen.getByPlaceholderText('Buscar en los servicios de Dra. Valentina Torres...')
    fireEvent.change(searchInput, { target: { value: 'Vacuna' } })

    const card = screen.getByText('Vacunación Polivalente')
    fireEvent.click(card)

    expect(onSelectService).toHaveBeenCalledWith(mockServices[1])
  })

  it('toggles view mode between grid and list', () => {
    const onSelectService = vi.fn()
    render(
      <VetServicesMarketplace
        vetId="vet-123"
        vetName="Dra. Valentina Torres"
        services={mockServices}
        servicesMetrics={mockMetrics}
        onSelectService={onSelectService}
      />
    )

    const listBtn = screen.getByLabelText('Vista Lista Detallada')
    fireEvent.click(listBtn)

    expect(screen.getAllByText('Tarifa').length).toBeGreaterThan(0)
  })
})
