// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import AppointmentsWidget from '../AppointmentsWidget'
import AppointmentItem from '../AppointmentItem'
import AppointmentsEmptyState from '../AppointmentsEmptyState'
import type { DashboardAppointment } from '../types'

const mockAppointments: DashboardAppointment[] = [
  {
    id: 'appt-1',
    appointment_date: '2026-10-15',
    appointment_time: '14:30:00',
    reason: 'Control anual',
    status: 'confirmed',
    modality: 'presencial',
    pets: {
      name: 'Max',
      assigned_vet_id: 'vet-1',
      assigned_vet: { avatar_url: 'https://example.com/vet1.jpg' },
    },
    appointment_services: [
      { medical_services: { name: 'Vacunación Antirrábica' } },
    ],
  },
  {
    id: 'appt-2',
    appointment_date: '2026-10-20',
    appointment_time: '10:00:00',
    reason: 'Revisión dermatológica',
    status: 'pending',
    modality: 'videollamada',
    pets: {
      name: 'Mimi',
      assigned_vet_id: 'vet-2',
      assigned_vet: null,
    },
    appointment_services: [],
  },
]

describe('AppointmentsWidget & Sub-components', () => {
  it('renders the header with badge count and link to calendar', () => {
    render(<AppointmentsWidget appointments={mockAppointments} />)

    expect(screen.getByText('Próximas Citas')).toBeInTheDocument()
    expect(screen.getByText('2 citas')).toBeInTheDocument()
    const calendarLink = screen.getByRole('link', { name: /ver calendario/i })
    expect(calendarLink).toHaveAttribute('href', '/owner/appointments')
  })

  it('renders appointment items with correct pet name, services, and badges', () => {
    render(<AppointmentsWidget appointments={mockAppointments} />)

    // First appointment
    expect(screen.getByText('Max')).toBeInTheDocument()
    expect(screen.getByText('Vacunación Antirrábica')).toBeInTheDocument()
    expect(screen.getByText('14:30')).toBeInTheDocument()
    expect(screen.getByText('Clínica')).toBeInTheDocument()
    expect(screen.getByText('Confirmada')).toBeInTheDocument()

    // Second appointment
    expect(screen.getByText('Mimi')).toBeInTheDocument()
    expect(screen.getByText('Revisión dermatológica')).toBeInTheDocument()
    expect(screen.getByText(/10:00/)).toBeInTheDocument()
    expect(screen.getByText('Video')).toBeInTheDocument()
    expect(screen.getByText('Pendiente')).toBeInTheDocument()
  })

  it('triggers onSelectAppointment when an appointment card is clicked', () => {
    const handleSelect = vi.fn()
    render(
      <AppointmentsWidget
        appointments={mockAppointments}
        onSelectAppointment={handleSelect}
      />
    )

    const firstCard = screen.getByRole('button', { name: /ver detalle de cita de max/i })
    fireEvent.click(firstCard)

    expect(handleSelect).toHaveBeenCalledTimes(1)
    expect(handleSelect).toHaveBeenCalledWith(mockAppointments[0])
  })

  it('shows loading state when loadingApptId matches the appointment id', () => {
    render(
      <AppointmentItem
        appointment={mockAppointments[0]}
        isLoading={true}
        isDisabled={true}
      />
    )

    const btn = screen.getByRole('button', { name: /ver detalle de cita de max/i })
    expect(btn).toBeDisabled()
    expect(btn.className).toContain('opacity-70')
  })

  it('renders empty state when there are no appointments', () => {
    const handleNew = vi.fn()
    render(
      <AppointmentsEmptyState onNewAppointment={handleNew} />
    )

    expect(screen.getByText('No tienes citas pendientes')).toBeInTheDocument()
    const newBtn = screen.getByRole('button', { name: /agendar nueva cita/i })
    fireEvent.click(newBtn)

    expect(handleNew).toHaveBeenCalledTimes(1)
  })

  it('dispatches custom event openAppointmentModal in empty state if onNewAppointment is omitted', () => {
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent')
    render(<AppointmentsWidget appointments={[]} />)

    expect(screen.getByText('No tienes citas pendientes')).toBeInTheDocument()
    const newBtn = screen.getByRole('button', { name: /agendar nueva cita/i })
    fireEvent.click(newBtn)

    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'openAppointmentModal' })
    )
    dispatchSpy.mockRestore()
  })
})
