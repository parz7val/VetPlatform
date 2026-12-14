// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import AgendaHome from '../AgendaHome'
import type { AgendaAppointment } from '../types'

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('../NewAppointmentModal', () => ({
  default: ({ onClose }: { onClose: () => void }) => (
    <div data-testid="new-appt-modal">
      <button onClick={onClose}>Cerrar Modal</button>
    </div>
  ),
}))

const mockAppointments: AgendaAppointment[] = [
  {
    id: 'appt-1',
    date: '2026-09-20',
    startTime: '10:00',
    durationMinutes: 30,
    status: 'confirmed',
    appointmentType: 'consultation',
    petId: 'pet-1',
    petName: 'Rocky',
    petSpecies: 'dog',
    petPhotoUrl: null,
    ownerId: 'owner-1',
    ownerName: 'Carlos Gómez',
    ownerEmail: 'carlos@example.com',
    ownerAvatarUrl: null,
    isVirtual: false,
    modality: 'presencial',
    reason: 'Vacunación y chequeo anual',
  },
  {
    id: 'appt-2',
    date: '2026-09-20',
    startTime: '11:30',
    durationMinutes: 45,
    status: 'pending',
    appointmentType: 'surgery',
    petId: 'pet-2',
    petName: 'Misi',
    petSpecies: 'cat',
    petPhotoUrl: null,
    ownerId: 'owner-2',
    ownerName: 'Ana Ruiz',
    ownerEmail: 'ana@example.com',
    ownerAvatarUrl: null,
    isVirtual: true,
    modality: 'videollamada',
    reason: 'Control postoperatorio',
  },
]

describe('AgendaHome (Modularized)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.HTMLElement.prototype.scrollIntoView = vi.fn()
  })

  it('renders agenda header, summary metrics, and appointments in day view', () => {
    render(
      <AgendaHome
        appointments={mockAppointments}
        initialView="day"
        initialDate="2026-09-20"
      />
    )

    expect(screen.getByText('Resumen de Agenda')).toBeDefined()
    expect(screen.getByText('Total Consultas')).toBeDefined()
    expect(screen.getByText('Rocky')).toBeDefined()
    expect(screen.getByText('Misi')).toBeDefined()
  })

  it('switches views between Day, Week, and Month', () => {
    render(
      <AgendaHome
        appointments={mockAppointments}
        initialView="day"
        initialDate="2026-09-20"
      />
    )

    // Switch to Week view using tab role
    const weekTab = screen.getByRole('tab', { name: /semana/i })
    fireEvent.click(weekTab)
    expect(screen.getByText('Consultas de la Semana')).toBeDefined()

    // Switch to Month view using tab role
    const monthTab = screen.getByRole('tab', { name: /mes/i })
    fireEvent.click(monthTab)
    expect(screen.getByText('Dom')).toBeDefined()
    expect(screen.getByText('Lun')).toBeDefined()
  })

  it('opens and closes PatientDetailPanel when an appointment is selected', () => {
    render(
      <AgendaHome
        appointments={mockAppointments}
        initialView="day"
        initialDate="2026-09-20"
      />
    )

    // Initially summary panel is shown
    expect(screen.getByText('Resumen de Agenda')).toBeDefined()

    // Click on appointment block Rocky
    const apptCard = screen.getByText('Rocky')
    fireEvent.click(apptCard)

    // Patient detail panel is now open showing Rocky and Carlos Gómez
    expect(screen.getByText('Carlos Gómez')).toBeDefined()
    expect(screen.queryByText('Resumen de Agenda')).toBeNull()

    // Close panel
    const closeBtn = screen.getByRole('button', { name: /cerrar panel/i })
    fireEvent.click(closeBtn)

    // Summary panel is restored
    expect(screen.getByText('Resumen de Agenda')).toBeDefined()
  })

  it('opens NewAppointmentModal when clicking on Nueva cita', () => {
    render(
      <AgendaHome
        appointments={mockAppointments}
        initialView="day"
        initialDate="2026-09-20"
      />
    )

    const newApptBtn = screen.getByRole('button', { name: /crear nueva cita/i })
    fireEvent.click(newApptBtn)

    expect(screen.getByTestId('new-appt-modal')).toBeDefined()

    const closeModalBtn = screen.getByText('Cerrar Modal')
    fireEvent.click(closeModalBtn)

    expect(screen.queryByTestId('new-appt-modal')).toBeNull()
  })
})
