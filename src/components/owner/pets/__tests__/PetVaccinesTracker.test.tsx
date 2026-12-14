// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import PetVaccinesTracker from '../PetVaccinesTracker'
import type { RecordWithVet, VaccineRows, VaccineAlerts } from '@/types'

const mockPush = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}))

const mockRecords: RecordWithVet[] = [
  {
    id: 'rec-1',
    visit_date: '2026-01-10',
    reason: 'Vacunación',
    notes: 'Vacuna Rabia anual',
    profiles: {
      full_name: 'Dr. John Doe',
    },
    vaccines: [
      {
        name: 'Rabia',
        lot: 'LOT-9988',
        next_date: '2027-01-10',
      },
    ],
  },
]

const mockInitialRows: VaccineRows = {
  obligatory: [
    {
      name: 'Rabia',
      status: 'active',
      appliedDate: '2026-01-10',
      nextDate: '2027-01-10',
      daysRemaining: 110,
      lot: 'LOT-9988',
      source: 'vet',
      history: [
        {
          appliedDate: '2026-01-10',
          lot: 'LOT-9988',
          source: 'vet',
          vetName: 'Dr. John Doe',
        },
      ],
    },
    {
      name: 'Polivalente',
      status: 'overdue',
      appliedDate: '2025-01-10',
      nextDate: '2026-01-10',
      daysRemaining: -40,
      lot: 'LOT-1122',
      source: 'owner',
      history: [
        {
          appliedDate: '2025-01-10',
          lot: 'LOT-1122',
          source: 'owner',
          vetName: 'Tutor',
        },
      ],
    },
  ],
  recommended: [
    {
      name: 'Leishmaniosis',
      status: 'pending',
      appliedDate: undefined,
      nextDate: undefined,
      daysRemaining: undefined,
      source: 'vet',
      history: [],
    },
  ],
}

const mockAlerts: VaccineAlerts = {
  overdue: [
    {
      name: 'Polivalente',
      status: 'overdue',
      appliedDate: '2025-01-10',
      nextDate: '2026-01-10',
      daysRemaining: -40,
      lot: 'LOT-1122',
      source: 'owner',
      history: [],
    },
  ],
  upcoming: [],
  pending: [],
}

describe('PetVaccinesTracker (Modularized Component)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    global.fetch = vi.fn().mockImplementation(() =>
      Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({
            record: {
              id: 'rec-new',
              pet_id: 'pet-123',
              record_type: 'vaccine',
              applied_date: '2026-09-20',
              next_date: '2027-09-20',
              vaccine_name: 'Tos de las Perreras',
              lot: 'LOT-NEW',
            },
          }),
      })
    )
  })

  it('renders correctly with title, alert banner and default obligatory tab', () => {
    render(
      <PetVaccinesTracker
        records={mockRecords}
        species="dog"
        petId="pet-123"
        initialRows={mockInitialRows}
        vaccineAlerts={mockAlerts}
      />
    )

    expect(screen.getByText('Vacunas')).toBeInTheDocument()
    expect(screen.getByText('Obligatorias')).toBeInTheDocument()
    expect(screen.getByText('Recomendadas')).toBeInTheDocument()
    expect(screen.getByText('Rabia')).toBeInTheDocument()
    expect(screen.getByText('Polivalente')).toBeInTheDocument()
    expect(screen.getByText('Al día')).toBeInTheDocument()
    expect(screen.getByText('Vencida')).toBeInTheDocument()
  })

  it('switches to Recomendadas tab and displays recommended vaccines', () => {
    render(
      <PetVaccinesTracker
        records={mockRecords}
        species="dog"
        petId="pet-123"
        initialRows={mockInitialRows}
        vaccineAlerts={mockAlerts}
      />
    )

    const recTab = screen.getByRole('button', { name: /Recomendadas/i })
    fireEvent.click(recTab)

    expect(screen.getByText('Leishmaniosis')).toBeInTheDocument()
    expect(screen.getByText('Pendiente')).toBeInTheDocument()
    expect(screen.queryByText('Rabia')).not.toBeInTheDocument()
  })

  it('expands and collapses dose history accordion when clicking row with history', () => {
    render(
      <PetVaccinesTracker
        records={mockRecords}
        species="dog"
        petId="pet-123"
        initialRows={mockInitialRows}
        vaccineAlerts={mockAlerts}
      />
    )

    expect(screen.queryByText(/Historial de Aplicaciones \(Rabia\)/i)).not.toBeInTheDocument()

    const rabiaRow = screen.getByText('Rabia')
    fireEvent.click(rabiaRow)

    expect(screen.getByText(/Historial de Aplicaciones \(Rabia\)/i)).toBeInTheDocument()
    expect(screen.getByText(/Dosis #1/i)).toBeInTheDocument()
    expect(screen.getByText(/Dr\. John Doe/i)).toBeInTheDocument()

    // Clicking again collapses
    fireEvent.click(rabiaRow)
    expect(screen.queryByText(/Historial de Aplicaciones \(Rabia\)/i)).not.toBeInTheDocument()
  })

  it('opens choice modal on Aplicar click, and allows booking appointment', () => {
    render(
      <PetVaccinesTracker
        records={mockRecords}
        species="dog"
        petId="pet-123"
        initialRows={mockInitialRows}
        vaccineAlerts={mockAlerts}
      />
    )

    const aplicarButtons = screen.getAllByRole('button', { name: /Aplicar/i })
    fireEvent.click(aplicarButtons[0]) // Polivalente is overdue so has Aplicar

    expect(screen.getByText(/¿Deseas solicitar una cita veterinaria para aplicar la vacuna/i)).toBeInTheDocument()

    const bookBtn = screen.getByRole('button', { name: /Solicitar una cita/i })
    fireEvent.click(bookBtn)

    expect(mockPush).toHaveBeenCalledWith(
      expect.stringContaining('/owner/appointments/book?pet=pet-123')
    )
  })

  it('opens custom add form modal and submits a new vaccine', async () => {
    render(
      <PetVaccinesTracker
        records={mockRecords}
        species="dog"
        petId="pet-123"
        initialRows={mockInitialRows}
        vaccineAlerts={mockAlerts}
      />
    )

    const addBtn = screen.getByRole('button', { name: /Registrar otra vacuna/i })
    fireEvent.click(addBtn)

    expect(screen.getByText('Registrar nueva vacuna')).toBeInTheDocument()

    const nameInput = screen.getByPlaceholderText('Ej. Rabia, Pentavalente...')
    fireEvent.change(nameInput, { target: { value: 'Tos de las Perreras' } })

    const submitBtn = screen.getByRole('button', { name: /Guardar/i })
    fireEvent.click(submitBtn)

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        '/api/owner/vaccines',
        expect.objectContaining({
          method: 'POST',
        })
      )
    })
  })

  it('displays validation error when submitting with empty vaccine name', async () => {
    render(
      <PetVaccinesTracker
        records={mockRecords}
        species="dog"
        petId="pet-123"
        initialRows={mockInitialRows}
        vaccineAlerts={mockAlerts}
      />
    )

    const addBtn = screen.getByRole('button', { name: /Registrar otra vacuna/i })
    fireEvent.click(addBtn)

    const form = screen.getByRole('button', { name: /Guardar/i }).closest('form')!
    fireEvent.submit(form)

    expect(screen.getByText('Escribe el nombre de la vacuna')).toBeInTheDocument()
  })

  it('displays countdowns and overdue tags accurately', () => {
    render(
      <PetVaccinesTracker
        records={mockRecords}
        species="dog"
        petId="pet-123"
        initialRows={mockInitialRows}
        vaccineAlerts={mockAlerts}
      />
    )

    // Rabia has 110 days remaining -> "en 110 días"
    expect(screen.getByText(/en 110 días/i)).toBeInTheDocument()

    // Polivalente has -40 days remaining -> "Vencida hace 40 días"
    expect(screen.getByText(/Vencida hace 40 días/i)).toBeInTheDocument()
  })
})
