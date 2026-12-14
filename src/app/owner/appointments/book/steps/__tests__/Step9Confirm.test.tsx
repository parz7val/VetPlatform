// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import '@testing-library/jest-dom'
import { Step9Confirm } from '../Step9Confirm'
import type { PetOption } from '@/types/appointment-flow'
import type { VetProfile } from '../../hooks/useVetData'
import type { MedicalService } from '../../booking-logic'

describe('Step9Confirm Component', () => {
  const mockPet: PetOption = {
    id: 'pet-1',
    name: 'Tobby',
    species: 'dog',
    clinics: [],
  }

  const mockVet: VetProfile = {
    id: 'vet-1',
    full_name: 'Laura Sánchez',
    gender: 'female',
    avatar_url: null,
    role: 'veterinarian',
    has_availability: true,
  }

  const mockServices: MedicalService[] = [
    {
      id: 'srv-1',
      name: 'Consulta General',
      description: 'Revisión general',
      price: 35,
      duration_minutes: 30,
      modality: 'videollamada',
      is_active: true,
    },
  ]

  it('renders summary data and voice dictation button in the reason section', () => {
    render(
      <Step9Confirm
        selectedPet={mockPet}
        vetProfile={mockVet}
        appointmentType="programada"
        modality="videollamada"
        selectedDate="2026-09-22"
        selectedTime="16:30"
        selectedServices={mockServices}
        reason="Chequeo rutinario"
        isPending={false}
        onReasonChange={vi.fn()}
        onConfirmBooking={vi.fn()}
      />
    )

    // Check pet & vet
    expect(screen.getByText('Tobby')).toBeInTheDocument()
    expect(screen.getByText('Dra. Laura Sánchez')).toBeInTheDocument()

    // Check voice dictation button
    expect(screen.getByRole('button', { name: /dictar por voz/i })).toBeInTheDocument()

    // Check confirm button enabled
    const confirmBtn = screen.getByRole('button', { name: /confirmar cita/i })
    expect(confirmBtn).toBeEnabled()
  })

  it('disables confirm button when reason is empty', () => {
    render(
      <Step9Confirm
        selectedPet={mockPet}
        vetProfile={mockVet}
        appointmentType="programada"
        modality="videollamada"
        selectedDate="2026-09-22"
        selectedTime="16:30"
        selectedServices={mockServices}
        reason=""
        isPending={false}
        onReasonChange={vi.fn()}
        onConfirmBooking={vi.fn()}
      />
    )

    const confirmBtn = screen.getByRole('button', { name: /confirmar cita/i })
    expect(confirmBtn).toBeDisabled()
  })
})
