import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as supabaseServerModule from '@/lib/supabase/server'
import * as supabaseAdminModule from '@/lib/supabase/admin'
import * as outboxModule from '@/services/outbox'
import * as appointmentLockModule from '@/lib/cache/appointmentLock'
import * as billingModule from '@/services/billing'

function createChainableQuery(resolvedData: any) {
  const chain: any = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    in: vi.fn(() => chain),
    gte: vi.fn(() => chain),
    order: vi.fn(() => chain),
    limit: vi.fn(() => chain),
    single: vi.fn(() => Promise.resolve({ data: resolvedData, error: null })),
    maybeSingle: vi.fn(() => Promise.resolve({ data: resolvedData, error: null })),
    then: (resolve: any) => Promise.resolve({ data: resolvedData, error: null }).then(resolve),
  }
  return chain
}

describe('Appointments Service — Outbox Integration Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('createAppointment encola appointment.created en outbox tras la persistencia exitosa', async () => {
    const mockUser = {
      id: 'owner-auth-uuid-1',
      email: 'owner@example.com',
      user_metadata: { full_name: 'Juan Perez', role: 'pet_owner' },
    }

    const mockProfile = {
      id: 'profile-owner-1',
      role: 'pet_owner',
      full_name: 'Juan Perez',
      email: 'owner@example.com',
    }

    const mockPet = {
      id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      name: 'Firulais',
      owner_id: 'profile-owner-1',
    }

    const mockVetProfile = {
      id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
      email: 'vet@example.com',
      full_name: 'Dra. Sanchez',
      gender: 'female',
      role: 'veterinarian',
    }

    let profileCount = 0
    const mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: mockUser }, error: null }),
      },
      from: vi.fn((table: string) => {
        if (table === 'profiles') {
          profileCount++
          return createChainableQuery(profileCount === 1 ? mockProfile : mockVetProfile)
        }
        if (table === 'pets') {
          return createChainableQuery(mockPet)
        }
        if (table === 'appointments') {
          return createChainableQuery([])
        }
        return createChainableQuery(null)
      }),
      rpc: vi.fn().mockImplementation((rpcName: string) => {
        if (rpcName === 'create_appointment_with_services') {
          return Promise.resolve({ data: 'appt-uuid-999', error: null })
        }
        if (rpcName === 'check_appointment_time_diff') {
          return Promise.resolve({ data: true, error: null })
        }
        return Promise.resolve({ data: null, error: null })
      }),
    }

    vi.spyOn(supabaseServerModule, 'createClient').mockResolvedValue(mockSupabase as any)
    vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockSupabase as any)
    vi.spyOn(appointmentLockModule, 'acquireAppointmentLock').mockResolvedValue({ acquired: true })
    vi.spyOn(appointmentLockModule, 'releaseAppointmentLock').mockResolvedValue(true)

    const queueOutboxSpy = vi.spyOn(outboxModule, 'queueOutboxEvent').mockResolvedValue({
      success: true,
      eventId: 'evt-outbox-1',
    })
    const processOutboxSpy = vi.spyOn(outboxModule, 'processOutboxEvents').mockResolvedValue({
      total: 1,
      succeeded: 1,
      failed: 0,
      results: [],
    })

    const { createAppointment } = await import('../appointments.service')

    const result = await createAppointment({
      petId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      vetId: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
      appointmentDate: '2027-10-15',
      appointmentTime: '11:00',
      reason: 'Revisión general y desparasitación',
      appointmentType: 'programada',
      modality: 'presencial',
      duration: 30,
      services: [],
    })

    expect(result.success).toBe(true)
    expect(result.appointmentId).toBe('appt-uuid-999')

    // Verificación crítica: queueOutboxEvent fue llamado con el evento y payload exactos
    expect(queueOutboxSpy).toHaveBeenCalledTimes(1)
    expect(queueOutboxSpy).toHaveBeenCalledWith(
      mockSupabase,
      expect.objectContaining({
        eventType: 'appointment.created',
        aggregateType: 'appointment',
        aggregateId: 'appt-uuid-999',
        payload: expect.objectContaining({
          appointmentId: 'appt-uuid-999',
          petName: 'Firulais',
          ownerName: 'Juan Perez',
          vetName: 'Dra. Sanchez',
          appointmentDate: '2027-10-15',
          appointmentTime: '11:00',
        }),
      })
    )

    // Verificación crítica: disparo reactivo en background
    expect(processOutboxSpy).toHaveBeenCalledWith({ limit: 5 })
  })

  it('cancelAppointment encola appointment.cancelled en outbox y ejecuta refund', async () => {
    const mockUser = {
      id: 'owner-auth-uuid-1',
      email: 'owner@example.com',
    }

    const mockProfile = {
      id: 'profile-owner-1',
      role: 'pet_owner',
      full_name: 'Juan Perez',
    }

    const mockAppt = {
      id: 'appt-uuid-cancel-1',
      status: 'pending',
      vet_id: 'profile-vet-2',
      owner_id: 'profile-owner-1',
      pet_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      appointment_date: '2026-09-20',
      appointment_time: '15:00',
      appointment_type: 'programada',
      pets: { name: 'Rocky' },
    }

    const updateMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        in: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'appt-uuid-cancel-1' }, error: null }),
          }),
        }),
      }),
    })

    const mockAdmin = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: mockUser }, error: null }),
      },
      from: vi.fn((table: string) => {
        if (table === 'profiles') {
          return createChainableQuery(mockProfile)
        }
        if (table === 'appointments') {
          const chain = createChainableQuery(mockAppt)
          chain.update = updateMock
          return chain
        }
        if (table === 'appointment_services') {
          return createChainableQuery([])
        }
        return createChainableQuery(null)
      }),
      rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
    }

    vi.spyOn(supabaseServerModule, 'createClient').mockResolvedValue(mockAdmin as any)
    vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockAdmin as any)
    vi.spyOn(billingModule, 'processAppointmentRefund').mockResolvedValue(undefined as any)

    const queueOutboxSpy = vi.spyOn(outboxModule, 'queueOutboxEvent').mockResolvedValue({
      success: true,
      eventId: 'evt-outbox-cancel-1',
    })
    const processOutboxSpy = vi.spyOn(outboxModule, 'processOutboxEvents').mockResolvedValue({
      total: 1,
      succeeded: 1,
      failed: 0,
      results: [],
    })

    const { cancelAppointment } = await import('../appointments.service')

    const result = await cancelAppointment('appt-uuid-cancel-1', 'Viaje imprevisto')

    expect(result.success).toBe(true)

    // Verificación crítica: queueOutboxEvent fue llamado con appointment.cancelled
    expect(queueOutboxSpy).toHaveBeenCalledTimes(1)
    expect(queueOutboxSpy).toHaveBeenCalledWith(
      mockAdmin,
      expect.objectContaining({
        eventType: 'appointment.cancelled',
        aggregateType: 'appointment',
        aggregateId: 'appt-uuid-cancel-1',
        payload: expect.objectContaining({
          appointmentId: 'appt-uuid-cancel-1',
          petName: 'Rocky',
          reason: 'Viaje imprevisto',
          cancelledBy: 'owner',
          targetProfileId: 'profile-vet-2',
        }),
      })
    )

    // Verificación crítica: disparo asíncrono
    expect(processOutboxSpy).toHaveBeenCalledWith({ limit: 5 })
  })

  it('createAppointment rechaza turnos programados en el pasado', async () => {
    const mockUser = {
      id: 'owner-auth-uuid-1',
      email: 'owner@example.com',
      user_metadata: { full_name: 'Juan Perez', role: 'pet_owner' },
    }

    const mockProfile = {
      id: 'profile-owner-1',
      role: 'pet_owner',
      full_name: 'Juan Perez',
      email: 'owner@example.com',
    }

    const mockPet = {
      id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      name: 'Firulais',
      owner_id: 'profile-owner-1',
    }

    const mockVetProfile = {
      id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
      email: 'vet@example.com',
      full_name: 'Dra. Sanchez',
      gender: 'female',
      role: 'veterinarian',
    }

    let profileCount = 0
    const mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: mockUser }, error: null }),
      },
      from: vi.fn((table: string) => {
        if (table === 'profiles') {
          profileCount++
          return createChainableQuery(profileCount === 1 ? mockProfile : mockVetProfile)
        }
        if (table === 'pets') {
          return createChainableQuery(mockPet)
        }
        if (table === 'appointments') {
          return createChainableQuery([])
        }
        return createChainableQuery(null)
      }),
    }

    vi.spyOn(supabaseServerModule, 'createClient').mockResolvedValue(mockSupabase as any)
    vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockSupabase as any)

    const { createAppointment } = await import('../appointments.service')

    const result = await createAppointment({
      petId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      vetId: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
      appointmentDate: '2020-01-01',
      appointmentTime: '10:00',
      reason: 'Revisión retroactiva no permitida',
      appointmentType: 'programada',
      modality: 'presencial',
      duration: 30,
      services: [],
    })

    expect(result.success).toBe(false)
    expect(result.error).toContain('No es posible agendar citas en fechas u horarios que ya han transcurrido')
  })

  it('createAppointment rechaza asignar perfiles que no tienen rol veterinarian (SEC-18)', async () => {
    const mockUser = { id: 'owner-auth-uuid-1', email: 'owner@example.com' }
    const mockProfile = { id: 'profile-owner-1', role: 'pet_owner', full_name: 'Juan Perez', email: 'owner@example.com' }
    const mockPet = { id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', name: 'Firulais', owner_id: 'profile-owner-1' }
    const nonVetTarget = { id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22', email: 'other@example.com', full_name: 'Otro Tutor', role: 'pet_owner' }

    let profileCount = 0
    const mockSupabase = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: mockUser }, error: null }) },
      from: vi.fn((table: string) => {
        if (table === 'profiles') {
          profileCount++
          return createChainableQuery(profileCount === 1 ? mockProfile : nonVetTarget)
        }
        if (table === 'pets') return createChainableQuery(mockPet)
        return createChainableQuery(null)
      }),
    }

    vi.spyOn(supabaseServerModule, 'createClient').mockResolvedValue(mockSupabase as any)
    vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockSupabase as any)

    const { createAppointment } = await import('../appointments.service')
    const result = await createAppointment({
      petId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      vetId: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
      appointmentDate: '2027-10-15',
      appointmentTime: '11:00',
      reason: 'Intento BOLA de rol',
      appointmentType: 'programada',
      modality: 'presencial',
      duration: 30,
      services: [],
    })

    expect(result.success).toBe(false)
    expect(result.error).toContain('no es un veterinario válido')
  })

  it('createAppointment libera el candado Redis ante fallo de horario/servicios y valida franja horaria exacta (SEC-19, SEC-47)', async () => {
    const mockUser = { id: 'owner-auth-uuid-1', email: 'owner@example.com' }
    const mockProfile = { id: 'profile-owner-1', role: 'pet_owner', full_name: 'Juan Perez', email: 'owner@example.com' }
    const mockPet = { id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', name: 'Firulais', owner_id: 'profile-owner-1' }
    const mockVetProfile = { id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22', email: 'vet@example.com', full_name: 'Dra. Sanchez', role: 'veterinarian' }

    let profileCount = 0
    const mockSupabase = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: mockUser }, error: null }) },
      from: vi.fn((table: string) => {
        if (table === 'profiles') {
          profileCount++
          return createChainableQuery(profileCount === 1 ? mockProfile : mockVetProfile)
        }
        if (table === 'pets') return createChainableQuery(mockPet)
        if (table === 'appointments') return createChainableQuery([])
        if (table === 'clinic_schedules') {
          return createChainableQuery([
            { start_time: '09:00:00', end_time: '13:00:00', allowed_service_ids: [] },
          ])
        }
        return createChainableQuery(null)
      }),
    }

    vi.spyOn(supabaseServerModule, 'createClient').mockResolvedValue(mockSupabase as any)
    vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockSupabase as any)
    vi.spyOn(appointmentLockModule, 'acquireAppointmentLock').mockResolvedValue({ acquired: true })
    const releaseSpy = vi.spyOn(appointmentLockModule, 'releaseAppointmentLock').mockResolvedValue(true)

    const { createAppointment } = await import('../appointments.service')
    const result = await createAppointment({
      petId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      vetId: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
      appointmentDate: '2027-10-15',
      appointmentTime: '23:00', // Fuera de horario 09:00-13:00
      reason: 'Reserva fuera de horario',
      appointmentType: 'programada',
      modality: 'presencial',
      duration: 30,
      services: [],
    })

    expect(result.success).toBe(false)
    expect(releaseSpy).toHaveBeenCalledTimes(1)
  })

  it('cancelAppointment bloquea carrera TOCTOU si la cita pasó a completed y no emite reembolso (SEC-22)', async () => {
    const mockUser = { id: 'owner-auth-uuid-1', email: 'owner@example.com' }
    const mockProfile = { id: 'profile-owner-1', role: 'pet_owner', full_name: 'Juan Perez' }
    const mockAppt = {
      id: 'appt-uuid-race-1',
      status: 'confirmed',
      vet_id: 'profile-vet-2',
      owner_id: 'profile-owner-1',
      pet_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      appointment_date: '2027-09-20',
      appointment_time: '15:00',
      appointment_type: 'programada',
      pets: { name: 'Rocky' },
    }

    const updateMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        in: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }), // perdió carrera
          }),
        }),
      }),
    })

    const mockAdmin = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: mockUser }, error: null }) },
      from: vi.fn((table: string) => {
        if (table === 'profiles') return createChainableQuery(mockProfile)
        if (table === 'appointments') {
          const chain = createChainableQuery(mockAppt)
          chain.update = updateMock
          return chain
        }
        if (table === 'appointment_services') return createChainableQuery([])
        return createChainableQuery(null)
      }),
      rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
    }

    vi.spyOn(supabaseServerModule, 'createClient').mockResolvedValue(mockAdmin as any)
    vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockAdmin as any)
    const refundSpy = vi.spyOn(billingModule, 'processAppointmentRefund').mockResolvedValue(undefined as any)

    const { cancelAppointment } = await import('../appointments.service')
    const result = await cancelAppointment('appt-uuid-race-1', 'Cancelación tardía en carrera')

    expect(result.success).toBe(false)
    expect(refundSpy).not.toHaveBeenCalled()
  })
})
