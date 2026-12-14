// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, screen } from '@testing-library/react'
import '@testing-library/jest-dom'

// Mock Supabase server and admin clients before importing services
vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn()
}))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn()
}))

vi.mock('@/lib/server-cache', () => ({
  getUserAndProfile: vi.fn()
}))

vi.mock('@/lib/stripe', () => ({
  getStripeClient: vi.fn(),
  getPlatformCurrency: vi.fn(() => 'EUR'),
  toDeterministicUuid: vi.fn(() => '00000000-0000-4000-8000-000000000001'),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/owner/dashboard',
}))

vi.mock('@/components/owner/DirectorioNotificationsBell', () => ({
  default: () => <div data-testid="notifications-bell" />,
}))

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
    channel: vi.fn().mockReturnValue({ on: vi.fn().mockReturnThis(), subscribe: vi.fn(), unsubscribe: vi.fn() }),
  }),
}))

vi.mock('@/components/owner/providers/OwnerDataContext', () => ({
  useOwnerData: () => ({ pets: [], unreadCount: 0 }),
  useOwnerProfile: () => null,
  useOwnerPets: () => ({ pets: [], loading: false, mutatePets: vi.fn() }),
}))

import { getUserAndProfile } from '@/lib/server-cache'
import { createAdminClient } from '@/lib/supabase/admin'
import { getStripeClient } from '@/lib/stripe'
import { processCheckout } from '@/services/billing'
import { Step8Payment } from '@/app/owner/appointments/book/steps/Step8Payment'
import OwnerTopHeader from '@/components/owner/OwnerTopHeader'
import VetDesktopSidebar from '@/components/vet/nav/VetDesktopSidebar'
import type { PetOption } from '@/types/appointment-flow'
import type { VetProfile } from '@/app/owner/appointments/book/hooks/useVetData'
import type { MedicalService } from '@/app/owner/appointments/book/booking-logic'

// ─── Sujetos Reales Extraídos de la Base de Datos Local ───
const REAL_DATABASE_USERS = {
  // 1. Tutor Tester Autorizado
  testerTutor: {
    id: 'c2f175d6-dba1-4c64-bc93-e6e5d30cd3f9',
    user_id: 'a12fc775-4929-4602-a4c2-392e638a2ad9',
    full_name: 'Mia Nicole',
    email: 'gestoriasleanga@gmail.com',
    role: 'pet_owner',
    is_tester: true,
  },
  // 2. Tutor Real de Control (NO TESTER)
  realTutor: {
    id: '3d673e9f-c213-4089-830a-51625fbd68a0',
    user_id: 'wilmer-real-user-id',
    full_name: 'Wilmer',
    email: 'wilmerjoselynchestaba@gmail.com',
    role: 'pet_owner',
    is_tester: false,
  },
  // 3. Veterinario Tester Autorizado
  testerVet: {
    id: '0ee15a42-0581-45c0-bb45-bd9c3f3a41fe',
    user_id: 'fd219171-c662-437e-8433-2cdb8ec24f21',
    full_name: 'Dr. Wilmer',
    email: 'wilmerlynch.colorplus@gmail.com',
    role: 'veterinarian',
    is_tester: true,
  },
  // 4. Veterinario Real de Control (NO TESTER)
  realVet: {
    id: 'c1e68fa7-2fa1-4a2a-ba92-bc2d2e52ae68',
    user_id: 'laura-vet-user-id',
    full_name: 'Dra. Laura Montserrat',
    email: 'vet1@vetplatform-seed.dev',
    role: 'veterinarian',
    is_tester: false,
  },
}

describe('Debugging & Verification Plan: Tester vs Real User Segregation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.restoreAllMocks()
  })

  // ═══════════════════════════════════════════════════════════════════
  // FASE 1: LÓGICA DE BACKEND & BFF (processCheckout)
  // ═══════════════════════════════════════════════════════════════════
  describe('Backend Gate: processCheckout Security & Segregation', () => {
    const mockAppointmentId = 'e1111111-1111-4111-8111-111111111111'
    const mockIdempotencyKey = 'f2222222-2222-4222-8222-222222222222'

    it('[Tester Tutor] Mia Nicole ejecuta bypass: Debe procesar el pago simulado y confirmar cita', async () => {
      // 1. Inyectar sesión de Mia Nicole (is_tester: true)
      vi.mocked(getUserAndProfile).mockResolvedValue({
        user: { id: REAL_DATABASE_USERS.testerTutor.user_id } as any,
        profile: REAL_DATABASE_USERS.testerTutor as any
      })

      // 2. Mock base de datos para la cita y sus servicios
      const mockAdmin = {
        from: vi.fn((table: string) => {
          if (table === 'payments') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: null })
                })
              }),
              insert: vi.fn().mockReturnValue({
                select: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({ data: { id: 'pay-1', status: 'completed' }, error: null })
                })
              })
            }
          }
          if (table === 'appointments') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: {
                      id: mockAppointmentId,
                      vet_id: REAL_DATABASE_USERS.realVet.id,
                      owner_id: REAL_DATABASE_USERS.testerTutor.id,
                      status: 'pending'
                    },
                    error: null
                  })
                })
              }),
              update: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    select: vi.fn().mockResolvedValue({ data: [{ id: mockAppointmentId }], error: null })
                  })
                })
              })
            }
          }
          if (table === 'appointment_services') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockResolvedValue({
                  data: [{ price_snapshot: 35.00, medical_services: { name: 'Consulta General' } }],
                  error: null
                })
              })
            }
          }
          if (table === 'invoices') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: null }),
                  order: vi.fn().mockReturnValue({
                    limit: vi.fn().mockReturnValue({
                      maybeSingle: vi.fn().mockResolvedValue({ data: { invoice_number: 10 } })
                    })
                  })
                })
              }),
              insert: vi.fn().mockReturnValue({
                select: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({ data: { id: 'inv-tester-1', invoice_number: 11 }, error: null })
                })
              })
            }
          }
          if (table === 'invoice_items') {
            return { insert: vi.fn().mockResolvedValue({ error: null }) }
          }
          return {}
        })
      }
      vi.mocked(createAdminClient).mockReturnValue(mockAdmin as any)

      // Ejecutar checkout con bypass y monto
      const result = await processCheckout({
        appointmentId: mockAppointmentId,
        amount: 35.00,
        paymentMethod: 'bypass',
        idempotencyKey: mockIdempotencyKey,
      })

      expect(result.success).toBe(true)
      expect((result as any).message).toContain('Pago simulado y cita confirmada')
    })

    it('[Ataque Adversarial / Bypass Rechazado] Usuario Real Wilmer intenta bypass: DEBE RECHAZARSE TAJANTEMENTE', async () => {
      // 1. Inyectar sesión de Wilmer Real (is_tester: false)
      vi.mocked(getUserAndProfile).mockResolvedValue({
        user: { id: REAL_DATABASE_USERS.realTutor.user_id } as any,
        profile: REAL_DATABASE_USERS.realTutor as any
      })

      const mockAdmin = {
        from: vi.fn((table: string) => {
          if (table === 'payments') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: null })
                })
              })
            }
          }
          if (table === 'appointments') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: {
                      id: mockAppointmentId,
                      vet_id: REAL_DATABASE_USERS.realVet.id,
                      owner_id: REAL_DATABASE_USERS.realTutor.id,
                      status: 'pending'
                    },
                    error: null
                  })
                })
              })
            }
          }
          if (table === 'appointment_services') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockResolvedValue({
                  data: [{ price_snapshot: 40.00, medical_services: { name: 'Vacunación' } }],
                  error: null
                })
              })
            }
          }
          return {}
        })
      }
      vi.mocked(createAdminClient).mockReturnValue(mockAdmin as any)

      // Intento con 'bypass' y monto > 0
      const resultBypass = await processCheckout({
        appointmentId: mockAppointmentId,
        amount: 40.00,
        paymentMethod: 'bypass',
        idempotencyKey: mockIdempotencyKey,
      })

      expect(resultBypass.success).toBe(false)
      expect(resultBypass.error).toContain('Método de pago no autorizado. Los pagos simulados están reservados para cuentas tester autorizadas.')

      // Intento con 'tester' y monto > 0
      const resultTester = await processCheckout({
        appointmentId: mockAppointmentId,
        amount: 40.00,
        paymentMethod: 'tester',
        idempotencyKey: 'a3333333-3333-4333-8333-333333333333',
      })

      expect(resultTester.success).toBe(false)
      expect(resultTester.error).toContain('Método de pago no autorizado. Los pagos simulados están reservados para cuentas tester autorizadas.')
    })

    it('[Usuario Real Stripe Path] Usuario Real Wilmer con tarjeta: Redirige a Stripe Checkout y no confirma prematuramente', async () => {
      vi.mocked(getUserAndProfile).mockResolvedValue({
        user: { id: REAL_DATABASE_USERS.realTutor.user_id } as any,
        profile: REAL_DATABASE_USERS.realTutor as any
      })

      const mockAdmin = {
        from: vi.fn((table: string) => {
          if (table === 'payments') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: null })
                })
              })
            }
          }
          if (table === 'appointments') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: {
                      id: mockAppointmentId,
                      vet_id: REAL_DATABASE_USERS.realVet.id,
                      owner_id: REAL_DATABASE_USERS.realTutor.id,
                      status: 'pending'
                    },
                    error: null
                  })
                })
              })
            }
          }
          if (table === 'appointment_services') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockResolvedValue({
                  data: [{ price_snapshot: 50.00, medical_services: { name: 'Consulta Dermatológica' } }],
                  error: null
                })
              })
            }
          }
          if (table === 'invoices') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: null }),
                  order: vi.fn().mockReturnValue({
                    limit: vi.fn().mockReturnValue({
                      maybeSingle: vi.fn().mockResolvedValue({ data: null })
                    })
                  })
                })
              }),
              insert: vi.fn().mockReturnValue({
                select: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({ data: { id: 'inv-pending-1' }, error: null })
                })
              })
            }
          }
          if (table === 'invoice_items') {
            return { insert: vi.fn().mockResolvedValue({ error: null }) }
          }
          return {}
        })
      }
      vi.mocked(createAdminClient).mockReturnValue(mockAdmin as any)

      // Mock respuesta de Stripe oficial
      const mockStripeSessionCreate = vi.fn().mockResolvedValue({
        id: 'cs_test_real_user_session_123',
        url: 'https://checkout.stripe.com/c/pay/cs_test_real_user_session_123',
      })
      vi.mocked(getStripeClient).mockReturnValue({
        checkout: {
          sessions: {
            create: mockStripeSessionCreate
          }
        }
      } as any)

      const result = await processCheckout({
        appointmentId: mockAppointmentId,
        amount: 50.00,
        paymentMethod: 'stripe',
        idempotencyKey: mockIdempotencyKey,
      })

      expect(result.success).toBe(true)
      expect((result as any).stripeSessionUrl).toBe('https://checkout.stripe.com/c/pay/cs_test_real_user_session_123')
      expect(mockStripeSessionCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          mode: 'payment',
          client_reference_id: mockAppointmentId,
        }),
        expect.any(Object)
      )
    })
  })

  // ═══════════════════════════════════════════════════════════════════
  // FASE 2: INTERFAZ VISUAL & CONTROLES FRONTEND (Step8Payment, Headers)
  // ═══════════════════════════════════════════════════════════════════
  describe('Frontend Segregation: Step8Payment, Headers & Navigation', () => {
    const mockPetMax: PetOption = {
      id: '0419bf76-c777-455e-a800-74967667259d',
      name: 'Max',
      species: 'dog',
      photo_url: null,
      clinics: [],
    }

    const mockVetProfile: VetProfile = {
      id: REAL_DATABASE_USERS.realVet.id,
      full_name: REAL_DATABASE_USERS.realVet.full_name,
      avatar_url: null,
      role: 'veterinarian',
      has_availability: true,
      gender: 'female',
    }

    const mockServices: MedicalService[] = [{
      id: 'srv-1',
      name: 'Consulta General Canina',
      description: 'Chequeo de salud',
      price: 35,
      duration_minutes: 30,
      modality: 'presencial',
      is_active: true,
    }]

    it('[Visual Check: Tutor Tester Mia Nicole] Debe ver banner de prueba y simulador de 1 clic', () => {
      render(
        <Step8Payment
          selectedPet={mockPetMax}
          tutorProfile={REAL_DATABASE_USERS.testerTutor}
          vetProfile={mockVetProfile}
          selectedDate="2026-09-20"
          selectedTime="10:00"
          selectedServices={mockServices}
          paymentConfirmed={false}
          isProcessingPayment={false}
          totalPrice={35}
          onConfirmPayment={vi.fn()}
        />
      )

      // 1. Banner DEV presente
      expect(screen.getByText(/Modo Tester Habilitado/i)).toBeInTheDocument()
      expect(screen.getByText('DEV')).toBeInTheDocument()

      // 2. Opción de simulador mencionada en el banner
      expect(screen.getByText(/Simulador Rápido/i)).toBeInTheDocument()
    })

    it('[Visual Check: Tutor Real Wilmer] NUNCA debe ver simulador rápido ni banner DEV ni Stripe Test', () => {
      render(
        <Step8Payment
          selectedPet={mockPetMax}
          tutorProfile={REAL_DATABASE_USERS.realTutor}
          vetProfile={mockVetProfile}
          selectedDate="2026-09-20"
          selectedTime="10:00"
          selectedServices={mockServices}
          paymentConfirmed={false}
          isProcessingPayment={false}
          totalPrice={35}
          onConfirmPayment={vi.fn()}
        />
      )

      // 1. Ausencia total de banner tester
      expect(screen.queryByText(/Modo Tester Habilitado/i)).not.toBeInTheDocument()
      expect(screen.queryByText('DEV')).not.toBeInTheDocument()

      // 2. Ausencia total del simulador de 1 clic
      expect(screen.queryAllByText(/Simulador Rápido/i)).toHaveLength(0)

      // 3. Ausencia de badges de test de Stripe
      expect(screen.queryByText(/Stripe Test/i)).not.toBeInTheDocument()

      // 4. Ausencia del badge de pasarela oficial eliminado
      expect(screen.queryByText(/Pasarela de pagos 100% oficial/i)).not.toBeInTheDocument()
    })

    it('[Header Check: Navegación Tutor] Badge 🧪 Tester condicionado exactamente al perfil', () => {
      // Render Tester
      const { unmount } = render(
        <OwnerTopHeader
          profileId={REAL_DATABASE_USERS.testerTutor.id}
          fullName={REAL_DATABASE_USERS.testerTutor.full_name}
          isTester={true}
        />
      )
      expect(screen.getAllByText(/Tester/i).length).toBeGreaterThanOrEqual(1)
      unmount()

      // Render Real
      render(
        <OwnerTopHeader
          profileId={REAL_DATABASE_USERS.realTutor.id}
          fullName={REAL_DATABASE_USERS.realTutor.full_name}
          isTester={false}
        />
      )
      expect(screen.queryByText(/Tester/i)).not.toBeInTheDocument()
    })

    it('[Sidebar Check: Veterinario] Dr. Wilmer (Tester) ve distintivo; Dra. Laura (Real) no lo ve', () => {
      const trackingMock = {
        isActive: false,
        isTracking: false,
        error: null,
        isDegraded: false,
        setIsActive: vi.fn(),
      }

      // Render Tester Vet
      const { unmount } = render(
        <VetDesktopSidebar
          sidebarHidden={false}
          toggleSidebarHidden={vi.fn()}
          userName={REAL_DATABASE_USERS.testerVet.full_name}
          currentPath="/vet/dashboard"
          available={true}
          toggleAvailability={vi.fn()}
          tracking={trackingMock}
          isTester={true}
        />
      )
      expect(screen.getByText(/Tester/i)).toBeInTheDocument()
      unmount()

      // Render Real Vet
      render(
        <VetDesktopSidebar
          sidebarHidden={false}
          toggleSidebarHidden={vi.fn()}
          userName={REAL_DATABASE_USERS.realVet.full_name}
          currentPath="/vet/dashboard"
          available={true}
          toggleAvailability={vi.fn()}
          tracking={trackingMock}
          isTester={false}
        />
      )
      expect(screen.queryByText(/Tester/i)).not.toBeInTheDocument()
    })
  })
})
