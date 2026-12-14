// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useBookingState } from '../hooks/useBookingState'

const mockPush = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}))

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
    },
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null }),
    }),
  }),
}))

const mockCreateAppointment = vi.fn()
const mockCancelAppointmentAction = vi.fn()
const mockRescheduleAppointmentAction = vi.fn()

vi.mock('@/app/actions/appointments', () => ({
  createAppointment: (...args: any[]) => mockCreateAppointment(...args),
  cancelAppointmentAction: (...args: any[]) => mockCancelAppointmentAction(...args),
  rescheduleAppointmentAction: (...args: any[]) => mockRescheduleAppointmentAction(...args),
}))

describe('useBookingState — Lifecycle & Orphan Appointment Shield', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
    mockCreateAppointment.mockResolvedValue({ success: true, appointmentId: 'appt-123' })
    mockCancelAppointmentAction.mockResolvedValue({ success: true })
  })

  const defaultProps = {
    ownerPets: [
      { id: 'pet-1', name: 'Rex', species: 'dog', photo_url: null, clinics: [], assigned_vet_id: null },
    ],
    initialVetId: 'vet-1',
    initialPetId: 'pet-1',
  }

  it('automatically cancels stale appointment when date or time changes after creation', async () => {
    const { result } = renderHook(() => useBookingState(defaultProps))

    act(() => {
      result.current.actions.setSelectedDate('2026-10-10')
      result.current.actions.setSelectedTime('10:00')
    })

    act(() => {
      result.current.actions.setCreatedAppointmentId('appt-stale-999')
    })

    expect(result.current.state.createdAppointmentId).toBe('appt-stale-999')

    // Simular que el usuario cambia la fecha
    act(() => {
      result.current.actions.setSelectedDate('2026-10-11')
    })

    expect(mockCancelAppointmentAction).toHaveBeenCalledWith(
      'appt-stale-999',
      'Reemplazada por cambio de parámetros en el asistente'
    )
    expect(result.current.state.createdAppointmentId).toBeNull()
  })

  it('cancels pending reservation explicitly via cancelPendingReservation', async () => {
    const { result } = renderHook(() => useBookingState(defaultProps))

    act(() => {
      result.current.actions.setCreatedAppointmentId('appt-to-cancel-456')
    })

    await act(async () => {
      await result.current.actions.cancelPendingReservation('Cancelada por el tutor')
    })

    expect(mockCancelAppointmentAction).toHaveBeenCalledWith(
      'appt-to-cancel-456',
      'Cancelada por el tutor'
    )
    expect(result.current.state.createdAppointmentId).toBeNull()
  })

  it('cancels previous appointment if handleConfirmBooking is invoked again with existing createdAppointmentId', async () => {
    const { result } = renderHook(() => useBookingState(defaultProps))

    const petUuid = '123e4567-e89b-12d3-a456-426614174000'
    const vetUuid = '123e4567-e89b-12d3-a456-426614174001'
    const srvUuid = '123e4567-e89b-12d3-a456-426614174002'

    act(() => {
      result.current.actions.setSelectedPetId(petUuid)
      result.current.actions.setVetId(vetUuid)
      result.current.actions.setModality('presencial')
      result.current.actions.setSelectedDate('2026-10-10')
      result.current.actions.setSelectedTime('10:00')
      result.current.actions.setReason('Revisión general rutinaria')
    })

    act(() => {
      result.current.actions.setCreatedAppointmentId('appt-old-111')
    })

    const sampleService = {
      id: srvUuid,
      name: 'Consulta General',
      price: 45,
      duration_minutes: 30,
      modality: 'presencial' as const,
      is_active: true,
      description: null,
    }

    await act(async () => {
      result.current.actions.handleConfirmBooking([sampleService])
    })

    // Debe haber cancelado la cita vieja antes de crear la nueva
    await waitFor(() => {
      expect(mockCancelAppointmentAction).toHaveBeenCalledWith(
        'appt-old-111',
        'Reemplazada por reconfiguración en el asistente'
      )
      expect(mockCreateAppointment).toHaveBeenCalled()
    })
  })

  it('caps rehydrated step at 8 when sessionStorage had step >= 9', () => {
    sessionStorage.setItem(
      'bookingWizardState',
      JSON.stringify({
        step: 9,
        selectedPetId: 'pet-1',
        vetId: 'vet-1',
        reason: 'Consulta general',
      })
    )

    const { result } = renderHook(() => useBookingState({ ...defaultProps, initialStep: 1 }))

    // No debe abrir directamente en el paso 9 sin cita creada, sino en el paso 8
    expect(result.current.state.step).toBe(8)
  })
})
