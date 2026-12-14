// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import '@testing-library/jest-dom'
import { Step8Payment } from '../Step8Payment'
import type { PetOption } from '@/types/appointment-flow'
import type { VetProfile } from '../../hooks/useVetData'
import type { MedicalService } from '../../booking-logic'

describe('Step8Payment Component', () => {
  const mockVet: VetProfile = {
    id: 'vet-1',
    full_name: 'Carlos Mendoza',
    avatar_url: null,
    role: 'veterinarian',
    has_availability: true,
    gender: 'male',
  }

  const mockServices: MedicalService[] = [
    {
      id: 'srv-1',
      name: 'Consulta General Canina',
      description: 'Chequeo completo de salud',
      price: 35,
      duration_minutes: 30,
      modality: 'presencial',
      is_active: true,
    },
  ]

  it('renders pet photo when photo_url is provided and does not display paw emoticon', () => {
    const petWithPhoto: PetOption = {
      id: 'pet-1',
      name: 'Firulais',
      species: 'dog',
      photo_url: 'https://images.unsplash.com/photo-firulais.jpg',
      clinics: [],
    }

    render(
      <Step8Payment
        selectedPet={petWithPhoto}
        vetProfile={mockVet}
        selectedDate="2026-09-20"
        selectedTime="10:00"
        selectedServices={mockServices}
        paymentConfirmed={false}
        isProcessingPayment={false}
        totalPrice={35}
        onConfirmPayment={vi.fn()}
      />
    )

    const petImg = screen.getByRole('img', { name: 'Firulais' })
    expect(petImg).toBeInTheDocument()
    expect(petImg).toHaveAttribute('src', 'https://images.unsplash.com/photo-firulais.jpg')
    expect(screen.queryByText('🐾')).not.toBeInTheDocument()
  })

  it('renders pet initial when photo_url is not provided', () => {
    const petWithoutPhoto: PetOption = {
      id: 'pet-2',
      name: 'Michi',
      species: 'cat',
      photo_url: null,
      clinics: [],
    }

    render(
      <Step8Payment
        selectedPet={petWithoutPhoto}
        vetProfile={mockVet}
        selectedDate="2026-09-20"
        selectedTime="10:00"
        selectedServices={mockServices}
        paymentConfirmed={false}
        isProcessingPayment={false}
        totalPrice={35}
        onConfirmPayment={vi.fn()}
      />
    )

    expect(screen.getByText('M')).toBeInTheDocument()
  })

  it('renders tutor photo and tutor name badge near the pet when tutorProfile is provided', () => {
    const petWithPhoto: PetOption = {
      id: 'pet-1',
      name: 'Firulais',
      species: 'dog',
      photo_url: 'https://images.unsplash.com/photo-firulais.jpg',
      clinics: [],
    }

    const tutor = {
      full_name: 'María García',
      avatar_url: 'https://images.unsplash.com/photo-maria.jpg',
    }

    render(
      <Step8Payment
        selectedPet={petWithPhoto}
        tutorProfile={tutor}
        vetProfile={mockVet}
        selectedDate="2026-09-20"
        selectedTime="10:00"
        selectedServices={mockServices}
        paymentConfirmed={false}
        isProcessingPayment={false}
        totalPrice={35}
        onConfirmPayment={vi.fn()}
      />
    )

    // Tutor badge near pet name (rendered as title on tutor avatar)
    expect(screen.getByTitle('Tutor: María García')).toBeInTheDocument()

    // Tutor mini-avatar
    const tutorImg = screen.getByRole('img', { name: 'María García' })
    expect(tutorImg).toBeInTheDocument()
    expect(tutorImg).toHaveAttribute('src', 'https://images.unsplash.com/photo-maria.jpg')
  })

  it('displays tester badge and bypass simulator button ONLY for tester users', () => {
    const pet: PetOption = {
      id: 'pet-1',
      name: 'Firulais',
      species: 'dog',
      photo_url: null,
      clinics: [],
    }

    const testerTutor = {
      full_name: 'Tester User',
      avatar_url: null,
      is_tester: true,
    }

    render(
      <Step8Payment
        selectedPet={pet}
        tutorProfile={testerTutor}
        vetProfile={mockVet}
        selectedDate="2026-09-20"
        selectedTime="10:00"
        selectedServices={mockServices}
        paymentConfirmed={false}
        isProcessingPayment={false}
        totalPrice={35}
        onConfirmPayment={vi.fn()}
      />
    )

    expect(screen.getByText(/Modo Tester Habilitado/i)).toBeInTheDocument()
    expect(screen.getAllByText(/Simulador Rápido \(1 Clic\)/i).length).toBeGreaterThanOrEqual(1)
  })

  it('strictly hides tester badge and bypass simulator for normal (real) users', () => {
    const pet: PetOption = {
      id: 'pet-1',
      name: 'Firulais',
      species: 'dog',
      photo_url: null,
      clinics: [],
    }

    const realTutor = {
      full_name: 'Usuario Real',
      avatar_url: null,
      is_tester: false,
    }

    render(
      <Step8Payment
        selectedPet={pet}
        tutorProfile={realTutor}
        vetProfile={mockVet}
        selectedDate="2026-09-20"
        selectedTime="10:00"
        selectedServices={mockServices}
        paymentConfirmed={false}
        isProcessingPayment={false}
        totalPrice={35}
        onConfirmPayment={vi.fn()}
      />
    )

    expect(screen.queryByText(/Modo Tester Habilitado/i)).not.toBeInTheDocument()
    expect(screen.queryAllByText(/Simulador Rápido \(1 Clic\)/i)).toHaveLength(0)
    expect(screen.queryByText(/Stripe Test/i)).not.toBeInTheDocument()
  })
})
