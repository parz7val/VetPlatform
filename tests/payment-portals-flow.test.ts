/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStorePaymentIntent, confirmStorePayment } from '@/services/owner/checkout.service'
import { processCheckout, createBookingPaymentIntent } from '@/services/billing/checkout.service'
import { createPlanPaymentIntent, confirmPlanPayment } from '@/services/owner/plans.service'
import * as stripeModule from '@/lib/stripe'
import * as serverCacheModule from '@/lib/server-cache'
import * as supabaseAdminModule from '@/lib/supabase/admin'

describe('Payment Portals — Multi-Portal End-to-End Logic', () => {
  const mockStripe = {
    paymentIntents: {
      create: vi.fn(),
      retrieve: vi.fn(),
    },
    refunds: {
      create: vi.fn(),
    },
  }

  beforeEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
    mockStripe.paymentIntents.create.mockReset()
    mockStripe.paymentIntents.retrieve.mockReset()
    mockStripe.refunds.create.mockReset()
    vi.spyOn(stripeModule, 'getStripeClient').mockReturnValue(mockStripe as any)
  })

  describe('Portal 1: Store / Tienda — 2-Phase Flow', () => {
    it('Fase 1: Crea PaymentIntent con automatic_payment_methods y cálculo anti-tampering', async () => {
      const mockAdmin = {
        from: vi.fn((table: string) => {
          if (table === 'products') {
            return {
              select: vi.fn().mockReturnValue({
                in: vi.fn().mockResolvedValue({
                  data: [
                    {
                      id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
                      name: 'Champú Antiparasitario',
                      price: 15.0,
                      item_type: 'product',
                      is_active: true,
                      stock_quantity: 20,
                    },
                  ],
                  error: null,
                }),
              }),
            }
          }
          return {}
        }),
      }

      vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockAdmin as any)

      mockStripe.paymentIntents.create.mockResolvedValue({
        id: 'pi_store_123',
        client_secret: 'pi_store_123_secret_xyz',
      })

      const result = await createStorePaymentIntent('owner-uuid-1', {
        items: [{ productId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', quantity: 1 }],
        deliveryMode: 'delivery',
        shippingAddress: 'Paseo de la Castellana 10, Madrid',
        paymentMethod: 'credit_card',
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.clientSecret).toBe('pi_store_123_secret_xyz')
        expect(result.data.subtotal).toBe(15.0)
        expect(result.data.shippingFee).toBe(2.99) // Menor a 25€ -> Envío 2.99€
        expect(result.data.total).toBe(17.99)
      }

      // Verifica que Stripe fue invocado con dynamic payment methods
      expect(mockStripe.paymentIntents.create).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: 1799,
          currency: 'eur',
          automatic_payment_methods: { enabled: true },
          metadata: expect.objectContaining({
            owner_id: 'owner-uuid-1',
            delivery_mode: 'delivery',
          }),
        })
      )
    })

    it('Fase 2: Confirma el pago verificado y ejecuta la RPC atómica', async () => {
      const mockAdmin = {
        from: vi.fn((table: string) => {
          if (table === 'products') {
            return {
              select: vi.fn().mockReturnValue({
                in: vi.fn().mockResolvedValue({
                  data: [
                    {
                      id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
                      name: 'Champú Antiparasitario',
                      price: 30.0,
                      item_type: 'product',
                      is_active: true,
                      stock_quantity: 20,
                    },
                  ],
                  error: null,
                }),
              }),
            }
          }
          return {}
        }),
        rpc: vi.fn().mockResolvedValue({
          data: 'order-confirmed-uuid-999',
          error: null,
        }),
      }

      vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockAdmin as any)

      mockStripe.paymentIntents.retrieve.mockResolvedValue({
        id: 'pi_store_123',
        status: 'succeeded',
      })

      const result = await confirmStorePayment('owner-uuid-1', {
        paymentIntentId: 'pi_store_123',
        items: [{ productId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', quantity: 1 }],
        deliveryMode: 'pickup',
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.orderId).toBe('order-confirmed-uuid-999')
        expect(result.data.total).toBe(30.0)
        expect(result.data.shippingFee).toBe(0) // Pickup -> 0€ envío
      }
      expect(mockAdmin.rpc).toHaveBeenCalledWith(
        'create_store_order_transaction',
        expect.objectContaining({
          p_owner_id: 'owner-uuid-1',
          p_total_amount: 30.0,
        })
      )
    })

    it('Fase 2: Emite reembolso automático si el stock se agotó durante el cobro', async () => {
      const mockAdmin = {
        from: vi.fn((table: string) => {
          if (table === 'products') {
            return {
              select: vi.fn().mockReturnValue({
                in: vi.fn().mockResolvedValue({
                  data: [
                    {
                      id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
                      name: 'Champú Antiparasitario',
                      price: 30.0,
                      item_type: 'product',
                      is_active: true,
                      stock_quantity: 0,
                    },
                  ],
                  error: null,
                }),
              }),
            }
          }
          return {}
        }),
        rpc: vi.fn().mockResolvedValue({
          data: null,
          error: { message: 'Stock insuficiente para el producto' },
        }),
      }

      vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockAdmin as any)

      mockStripe.paymentIntents.retrieve.mockResolvedValue({
        id: 'pi_store_conflict_123',
        status: 'succeeded',
      })
      mockStripe.refunds.create.mockResolvedValue({ id: 're_123' })

      const result = await confirmStorePayment('owner-uuid-1', {
        paymentIntentId: 'pi_store_conflict_123',
        items: [{ productId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', quantity: 1 }],
        deliveryMode: 'pickup',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.code).toBe('INSUFFICIENT_STOCK')
        expect(result.error).toContain('reembolsado automáticamente')
      }
      expect(mockStripe.refunds.create).toHaveBeenCalledWith(
        expect.objectContaining({ payment_intent: 'pi_store_conflict_123' }),
        expect.any(Object)
      )
    })
  })

  describe('Portal 2: Appointments / Citas — Intent & Bypass', () => {
    it('createBookingPaymentIntent activa bypass isTester para usuarios tester autorizados', async () => {
      vi.spyOn(serverCacheModule, 'getUserAndProfile').mockResolvedValue({
        user: { id: 'auth-user-1' } as any,
        profile: { id: 'owner-uuid-1', is_tester: true, role: 'pet_owner' } as any,
      })

      const mockAdmin = {
        from: vi.fn((table: string) => {
          if (table === 'appointments') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue({
                      data: {
                        id: 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33',
                        vet_id: 'vet-uuid-1',
                        owner_id: 'owner-uuid-1',
                        status: 'pending',
                      },
                      error: null,
                    }),
                  }),
                }),
              }),
            }
          }
          if (table === 'appointment_services') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockResolvedValue({
                  data: [
                    {
                      price_snapshot: 45.0,
                      medical_services: { name: 'Consulta Médica', is_active: true },
                    },
                  ],
                  error: null,
                }),
              }),
            }
          }
          if (table === 'invoices') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: 'inv-uuid-1', status: 'pending' },
                  }),
                }),
              }),
              update: vi.fn().mockReturnValue({
                eq: vi.fn().mockResolvedValue({ error: null }),
              }),
            }
          }
          return {}
        }),
      }

      vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockAdmin as any)

      const result = await createBookingPaymentIntent('c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33')

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.isTester).toBe(true)
        expect(result.amount).toBe(45.0)
      }
      // No debe llamar a Stripe en modo tester
      expect(mockStripe.paymentIntents.create).not.toHaveBeenCalled()
    })

    it('processCheckout ejecuta simulación para tester y confirma la cita de forma idempotente', async () => {
      vi.spyOn(serverCacheModule, 'getUserAndProfile').mockResolvedValue({
        user: { id: 'auth-user-1' } as any,
        profile: { id: 'owner-uuid-1', is_tester: true, role: 'pet_owner' } as any,
      })

      const apptUpdateMock = vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            select: vi.fn().mockResolvedValue({ data: [{ id: 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33' }], error: null }),
          }),
        }),
      })

      const mockAdmin = {
        from: vi.fn((table: string) => {
          if (table === 'payments') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: null }),
                }),
              }),
              insert: vi.fn().mockReturnValue({
                select: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: { id: 'pay-uuid-1', status: 'completed' },
                    error: null,
                  }),
                }),
              }),
            }
          }
          if (table === 'appointments') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: {
                      id: 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33',
                      vet_id: 'vet-uuid-1',
                      owner_id: 'owner-uuid-1',
                    },
                    error: null,
                  }),
                }),
              }),
              update: apptUpdateMock,
            }
          }
          if (table === 'appointment_services') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockResolvedValue({
                  data: [
                    {
                      price_snapshot: 35.0,
                      medical_services: { name: 'Revisión General', is_active: true },
                    },
                  ],
                  error: null,
                }),
              }),
            }
          }
          if (table === 'invoices') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: 'inv-uuid-1', invoice_number: 10, status: 'pending' },
                  }),
                }),
              }),
              update: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  select: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({
                      data: { id: 'inv-uuid-1' },
                      error: null,
                    }),
                  }),
                }),
              }),
            }
          }
          return {}
        }),
      }

      vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockAdmin as any)

      const result = await processCheckout({
        appointmentId: 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33',
        amount: 35.0,
        paymentMethod: 'bypass',
        idempotencyKey: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      })

      expect(result.success).toBe(true)
      expect(result.message).toContain('Pago simulado')
    })
  })

  describe('Portal 3: Health Plans / Planes de Salud — Intent & Confirmation Gateway', () => {
    it('Fase 1: Crea PaymentIntent para plan de pago con metadata de salud y dynamic payment methods', async () => {
      mockStripe.paymentIntents.create.mockResolvedValue({
        id: 'pi_plan_health_999',
        client_secret: 'pi_plan_health_999_secret_abc',
      })

      const mockAdmin = {
        from: vi.fn((table: string) => {
          if (table === 'profiles') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: { id: 'owner-plan-1', is_tester: false, role: 'pet_owner' },
                    error: null,
                  }),
                }),
              }),
            }
          }
          if (table === 'user_plans') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({
                      data: {
                        id: 'plan-pro-id',
                        name: 'Plan Pro / Familiar',
                        price_per_seat: 9.99,
                        is_active: true,
                      },
                      error: null,
                    }),
                  }),
                }),
              }),
            }
          }
          return {}
        }),
      }

      vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockAdmin as any)

      const result = await createPlanPaymentIntent('owner-plan-1', 'plan-pro-id', 'monthly')

      expect(result.success).toBe(true)
      expect(result.clientSecret).toBe('pi_plan_health_999_secret_abc')
      expect(result.paymentIntentId).toBe('pi_plan_health_999')
      expect(result.total).toBe(9.99)
      expect(mockStripe.paymentIntents.create).toHaveBeenCalledWith({
        amount: 999,
        currency: 'eur',
        automatic_payment_methods: { enabled: true },
        metadata: {
          type: 'user_plan',
          profile_id: 'owner-plan-1',
          plan_id: 'plan-pro-id',
          plan_name: 'Plan Pro / Familiar',
          billing_period: 'monthly',
        },
      })
    })

    it('Fase 2: Confirma plan validando PaymentIntent en Stripe', async () => {
      mockStripe.paymentIntents.retrieve.mockResolvedValue({
        id: 'pi_plan_health_999',
        status: 'succeeded',
        metadata: {
          type: 'user_plan',
          profile_id: 'owner-plan-1',
          plan_id: 'plan-pro-id',
        },
      })

      const mockUpdate = vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null }),
      })

      const mockAdmin = {
        from: vi.fn((table: string) => {
          if (table === 'profiles') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: { id: 'owner-plan-1', is_tester: false, role: 'pet_owner' },
                    error: null,
                  }),
                }),
              }),
              update: mockUpdate,
            }
          }
          if (table === 'user_plans') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({
                      data: {
                        id: 'plan-pro-id',
                        name: 'Plan Pro / Familiar',
                        price_per_seat: 9.99,
                        permissions: { max_pets: 3 },
                        is_active: true,
                      },
                      error: null,
                    }),
                  }),
                }),
              }),
            }
          }
          return {}
        }),
      }

      vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockAdmin as any)

      const result = await confirmPlanPayment(
        'owner-plan-1',
        'plan-pro-id',
        'monthly',
        'pi_plan_health_999',
        false
      )

      expect(result.success).toBe(true)
      expect(result.updatedPlan?.name).toBe('Plan Pro / Familiar')
      expect(mockUpdate).toHaveBeenCalledWith({ user_plan_id: 'plan-pro-id' })
    })

    it('Fase 2: Permite Tester Bypass solo para usuarios con is_tester o superadmin', async () => {
      const mockUpdate = vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null }),
      })

      const mockAdmin = {
        from: vi.fn((table: string) => {
          if (table === 'profiles') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: { id: 'tester-owner', is_tester: true, role: 'pet_owner' },
                    error: null,
                  }),
                }),
              }),
              update: mockUpdate,
            }
          }
          if (table === 'user_plans') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({
                      data: {
                        id: 'plan-premium-id',
                        name: 'Plan Premium',
                        price_per_seat: 19.99,
                        permissions: { max_pets: 999 },
                        is_active: true,
                      },
                      error: null,
                    }),
                  }),
                }),
              }),
            }
          }
          return {}
        }),
      }

      vi.spyOn(supabaseAdminModule, 'createAdminClient').mockReturnValue(mockAdmin as any)

      const result = await confirmPlanPayment(
        'tester-owner',
        'plan-premium-id',
        'annual',
        undefined,
        true
      )

      expect(result.success).toBe(true)
      expect(result.isTesterBypass).toBe(true)
      expect(mockUpdate).toHaveBeenCalledWith({ user_plan_id: 'plan-premium-id' })
    })
  })
})
