import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getUserAndProfile } from '@/lib/server-cache'
import { formatDbError } from '@/lib/errors/db-error'
import { getPlatformCurrency } from '@/lib/utils/currency'
import { getStripeClient } from '@/lib/stripe'
import { checkoutSchema, type BookingPaymentIntentResult } from './types'
import { calculateAppointmentSnapshotTotal } from './billing-helpers'

/**
 * Procesamiento adaptativo de checkout:
 *  - Tester (is_tester=true) o cita gratuita: bypass Stripe, marca pago como 'paid' directamente.
 *  - Producción: llama a Stripe con AbortSignal.timeout(8000) y rollback automático ante fallo.
 *
 * CRÍTICO: el monto SIEMPRE se recalcula desde DB (snapshot), nunca del cliente.
 */
export async function processCheckout(data: unknown) {
  try {
    const { user, profile } = await getUserAndProfile()
    if (!user || !profile) return { success: false, error: 'No autorizado' }

    const parsed = checkoutSchema.safeParse(data)
    if (!parsed.success) {
      console.warn('[processCheckout] Zod validation failed:', parsed.error.issues)
      return { success: false, error: 'Datos de checkout inválidos' }
    }
    const validated = parsed.data

    const admin = createAdminClient?.() || (await createClient())

    // Anti Double-Spending
    const { data: existingPayment } = await admin
      .from('payments')
      .select('id, invoice_id, amount, status')
      .eq('idempotency_key', validated.idempotencyKey)
      .maybeSingle()

    if (existingPayment) {
      console.log(`[processCheckout] Retornando éxito idempotente para la clave: ${validated.idempotencyKey}`)
      return { success: true, data: existingPayment, message: 'Pago ya procesado (idempotente)' }
    }

    const { data: appt, error: apptErr } = await admin
      .from('appointments')
      .select('id, vet_id, owner_id')
      .eq('id', validated.appointmentId)
      .maybeSingle()

    if (apptErr || !appt) return { success: false, error: 'Cita no encontrada' }
    const isOwner = appt.owner_id === profile.id || appt.owner_id === user.id || profile.role === 'superadmin'
    if (!isOwner) return { success: false, error: 'Acceso denegado: esta cita pertenece a otro tutor' }
    if (!appt.vet_id) return { success: false, error: 'Debe haber un veterinario asignado para facturar' }

    // Recalcular monto real server-side y verificar validez del servicio (Anti-Tampering)
    const { data: servicesData, error: srvErr } = await admin
      .from('appointment_services')
      .select('price_snapshot, medical_services(name, is_active)')
      .eq('appointment_id', appt.id)

    if (srvErr || !servicesData || servicesData.length === 0) {
      return { success: false, error: 'No se encontraron servicios para facturar en esta cita' }
    }

    const inactiveService = servicesData.find((s: any) => s.medical_services?.is_active === false)
    if (inactiveService) {
      return {
        success: false,
        error: `El servicio '${(inactiveService.medical_services as any)?.name || 'clínico'}' ya no está activo en el catálogo del veterinario. No se puede procesar el pago.`,
      }
    }

    const { realTotalCents, realTotal } = calculateAppointmentSnapshotTotal(servicesData as any)

    if (typeof validated.amount === 'number' && Math.abs(validated.amount - realTotal) > 0.01) {
      console.error(
        `[SECURITY AUDIT] Intento de manipulación de precio en checkout. Tutor: ${profile.id}, Cita: ${appt.id}. Intentó pagar: $${validated.amount}, Real: $${realTotal}`
      )
    }

    // A. MODO SEGURO / SIMULADO (ESTRICTAMENTE PARA TESTERS/SUPERADMINS O SERVICIOS GRATUITOS)
    const isTesterUser = profile.is_tester === true || profile.role === 'superadmin'
    const isBypassRequested = isTesterUser && (validated.paymentMethod === 'bypass' || validated.paymentMethod === 'tester')
    const isSafeSimulatedCheckout = (isTesterUser && (isBypassRequested || profile.is_tester === true)) || realTotalCents === 0

    if (!isTesterUser && realTotalCents > 0) {
      if (validated.paymentMethod === 'bypass' || validated.paymentMethod === 'tester') {
        console.error(`[SECURITY AUDIT] Intento no autorizado de pago de prueba por usuario real ${profile.id} en cita ${appt.id}`)
        return {
          success: false,
          error: 'Método de pago no autorizado. Los pagos simulados están reservados para cuentas tester autorizadas.',
        }
      }
    }

    // Recuperar factura existente
    let existingInvoice: { id: string; invoice_number: number; status: string } | null = null
    try {
      const invQuery = admin.from('invoices')
      if (invQuery && typeof invQuery.select === 'function') {
        const { data: found } = await invQuery
          .select('id, invoice_number, status')
          .eq('appointment_id', appt.id)
          .maybeSingle()

        if (found) {
          existingInvoice = found
        }
      }
    } catch {
      existingInvoice = null
    }

    if (isSafeSimulatedCheckout) {
      let invoice: { id: string } | null = null
      if (existingInvoice) {
        const { data: updatedInv, error: invUpdateErr } = await admin
          .from('invoices')
          .update({ status: 'paid' })
          .eq('id', existingInvoice.id)
          .select('id')
          .single()

        if (invUpdateErr) {
          console.error('[processCheckout] Error updating invoice in test mode:', invUpdateErr)
          return { success: false, error: 'Error al actualizar la factura existente' }
        }
        invoice = updatedInv
      } else {
        let retries = 3;
        let newInvoice = null;
        let invCreateErr = null;

        while (retries > 0) {
          const { data: maxInv } = await admin.from('invoices').select('invoice_number').eq('vet_id', appt.vet_id).order('invoice_number', { ascending: false }).limit(1).maybeSingle();
          const currentNextNumber = (maxInv?.invoice_number || 0) + 1;

          const { data: createdInvoice, error } = await admin
            .from('invoices')
            .insert({
              appointment_id: appt.id,
              vet_id: appt.vet_id,
              invoice_number: currentNextNumber,
              status: 'paid',
              subtotal: realTotal,
              tax_amount: 0,
              total: realTotal,
            })
            .select('id')
            .single()

          if (error) {
            if (error.code === '23505' || error.message?.includes('unique constraint')) {
              retries--;
              continue;
            }
            invCreateErr = error;
            break;
          }
          newInvoice = createdInvoice;
          break;
        }

        if (invCreateErr || !newInvoice) {
          console.error('[processCheckout] Error creating invoice in test mode:', invCreateErr)
          return { success: false, error: 'Error al generar la factura' }
        }
        invoice = newInvoice

        const invoiceItemsToInsert = servicesData.map((s: any) => ({
          invoice_id: newInvoice.id,
          service_name: (s.medical_services as any)?.name || 'Consulta Médica Veterinaria',
          unit_price: Number(s.price_snapshot),
          quantity: 1,
          total_price: Number(s.price_snapshot),
          item_type: 'service',
        }))

        const { error: itemErr } = await admin
          .from('invoice_items')
          .insert(
            invoiceItemsToInsert.length > 0
              ? invoiceItemsToInsert
              : [
                  {
                    invoice_id: newInvoice.id,
                    service_name: 'Atención Médica Veterinaria',
                    unit_price: realTotal,
                    quantity: 1,
                    total_price: realTotal,
                    item_type: 'service',
                  },
                ]
          )

        if (itemErr) {
          console.error('[processCheckout] Error creating invoice details, rolling back:', itemErr)
          await admin.from('invoices').delete().eq('id', newInvoice.id).eq('vet_id', appt.vet_id)
          return { success: false, error: 'Error al registrar detalles de la factura' }
        }
      }

      if (!invoice) {
        return { success: false, error: 'Error al recuperar o crear factura' }
      }

      const { data: newPayment, error: payErr } = await admin
        .from('payments')
        .insert({
          invoice_id: invoice.id,
          amount: realTotal,
          payment_method: validated.paymentMethod ?? 'bypass',
          gateway_reference_id: 'test-simulated-checkout',
          idempotency_key: validated.idempotencyKey,
          status: 'completed',
        })
        .select()
        .single()

      if (payErr) {
        console.error('[processCheckout] Error creating payment, rolling back:', payErr)
        await admin.from('invoices').delete().eq('id', invoice.id).eq('vet_id', appt.vet_id)
        return { success: false, error: 'Error al registrar el pago' }
      }

      const apptConfirmQuery = admin
        .from('appointments')
        .update({ status: 'confirmed', updated_at: new Date().toISOString() })
        .eq('id', appt.id)
        .eq('vet_id', appt.vet_id)

      const { data: updatedApptRows, error: apptConfirmErr } =
        typeof (apptConfirmQuery as any)?.select === 'function'
          ? await (apptConfirmQuery as any).select('id')
          : await apptConfirmQuery

      if (apptConfirmErr) {
        console.error('[processCheckout] Error confirming appointment:', apptConfirmErr)
        return { success: false, error: formatDbError(apptConfirmErr, 'Error al actualizar el estado de la cita') }
      }

      if (updatedApptRows && Array.isArray(updatedApptRows) && updatedApptRows.length === 0) {
        return { success: false, error: 'Cita no encontrada o no se pudo confirmar' }
      }

      return { success: true, data: newPayment, message: 'Pago simulado y cita confirmada exitosamente' }
    } else {
      // B. CAMINO PRODUCCIÓN (STRIPE EN VIVO)
      let newlyCreatedPendingInvoiceId: string | null = null;

      if (!existingInvoice) {
        const { data: newPendingInvoice, error: pendingInvErr } = await admin
          .from('invoices')
          .insert({
            appointment_id: appt.id,
            vet_id: appt.vet_id,
            status: 'pending',
            subtotal: realTotal,
            tax_amount: 0,
            total: realTotal,
          })
          .select('id')
          .single()

        if (!pendingInvErr && newPendingInvoice) {
          newlyCreatedPendingInvoiceId = newPendingInvoice.id;
          const invoiceItemsToInsert = servicesData.map((s: any) => ({
            invoice_id: newPendingInvoice.id,
            service_name: (s.medical_services as any)?.name || 'Consulta Médica Veterinaria',
            unit_price: Number(s.price_snapshot),
            quantity: 1,
            total_price: Number(s.price_snapshot),
            item_type: 'service',
          }))

          await admin.from('invoice_items').insert(
            invoiceItemsToInsert.length > 0
              ? invoiceItemsToInsert
              : [
                  {
                    invoice_id: newPendingInvoice.id,
                    service_name: 'Atención Médica Veterinaria',
                    unit_price: realTotal,
                    quantity: 1,
                    total_price: realTotal,
                    item_type: 'service',
                  },
                ]
          )
        }
      }

      try {
        const stripe = getStripeClient()
        const expiresAt = Math.floor(Date.now() / 1000) + 30 * 60
        const session = await stripe.checkout.sessions.create(
          {
            line_items: [
              {
                price_data: {
                  currency: getPlatformCurrency().toLowerCase(),
                  product_data: {
                    name: 'Atención Médica Veterinaria',
                  },
                  unit_amount: realTotalCents,
                },
                quantity: 1,
              },
            ],
            mode: 'payment',
            expires_at: expiresAt,
            success_url: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/owner/appointments?new=true&session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/owner/appointments?cancelled=true`,
            client_reference_id: appt.id,
          },
          {
            timeout: 8000,
          }
        )

        if (!session.url) {
          console.error('[processCheckout] Stripe Checkout session created without URL')
          return { success: false, error: 'La pasarela de pagos no devolvió una URL válida' }
        }

        return { success: true, stripeSessionId: session.id, stripeSessionUrl: session.url }
      } catch (fetchErr: any) {
        console.error('[processCheckout] Stripe connection failed or timed out:', fetchErr)
        if (newlyCreatedPendingInvoiceId) {
          console.log('[processCheckout] Rolling back orphan pending invoice:', newlyCreatedPendingInvoiceId);
          await admin.from('invoice_items').delete().eq('invoice_id', newlyCreatedPendingInvoiceId);
          await admin.from('invoices').delete().eq('id', newlyCreatedPendingInvoiceId);
        }
        return { success: false, error: 'Error de red o timeout al conectar con la pasarela de pagos' }
      }
    }
  } catch (err: any) {
    console.error('[processCheckout] Error:', err)
    return { success: false, error: err.message || 'Error interno del servidor' }
  }
}

/**
 * Crea un Stripe PaymentIntent para el flujo Embedded Elements (Flujo B).
 * Autentica al owner, verifica posesión de la cita (Anti-BOLA),
 * recalcula el monto server-side (Anti-Tampering) y retorna el client_secret
 * para que el frontend monte <PaymentElement>.
 */
export async function createBookingPaymentIntent(appointmentId: string): Promise<BookingPaymentIntentResult> {
  try {
    const { user, profile } = await getUserAndProfile()
    if (!user || !profile) return { success: false, error: 'No autorizado' }

    if (!appointmentId || typeof appointmentId !== 'string') {
      return { success: false, error: 'ID de cita inválido' }
    }

    const admin = createAdminClient()

    // Anti-BOLA: verificar que la cita pertenece al owner autenticado
    const { data: appt, error: apptErr } = await admin
      .from('appointments')
      .select('id, vet_id, owner_id, status')
      .eq('id', appointmentId)
      .eq('owner_id', profile.id)
      .maybeSingle()

    if (apptErr) {
      console.error('[createBookingPaymentIntent] DB error fetching appointment:', apptErr.message)
      return { success: false, error: 'Error al verificar la cita' }
    }
    if (!appt) return { success: false, error: 'Cita no encontrada o no autorizada' }
    if (!appt.vet_id) return { success: false, error: 'Debe haber un veterinario asignado para procesar el pago' }

    // Recalcular monto real server-side (Anti-Tampering)
    const { data: servicesData, error: srvErr } = await admin
      .from('appointment_services')
      .select('price_snapshot, medical_services(name, is_active)')
      .eq('appointment_id', appt.id)

    if (srvErr) {
      console.error('[createBookingPaymentIntent] DB error fetching services:', srvErr.message)
      return { success: false, error: 'Error al obtener servicios de la cita' }
    }
    if (!servicesData || servicesData.length === 0) {
      return { success: false, error: 'No se encontraron servicios para facturar en esta cita' }
    }

    const inactiveService = servicesData.find((s: any) => s.medical_services?.is_active === false)
    if (inactiveService) {
      return {
        success: false,
        error: `El servicio '${(inactiveService.medical_services as any)?.name || 'clínico'}' ya no está activo. No se puede procesar el pago.`,
      }
    }

    const { realTotalCents, realTotal } = calculateAppointmentSnapshotTotal(servicesData as any)

    // Asegurar o registrar factura preliminar en estado 'pending'
    const { data: existingInvoice } = await admin
      .from('invoices')
      .select('id, status')
      .eq('appointment_id', appt.id)
      .maybeSingle()

    let newlyCreatedPendingInvoiceId: string | null = null;

    if (!existingInvoice) {
      const { data: newPendingInvoice, error: pendingInvErr } = await admin
        .from('invoices')
        .insert({
          appointment_id: appt.id,
          vet_id: appt.vet_id,
          status: 'pending',
          subtotal: realTotal,
          tax_amount: 0,
          total: realTotal,
        })
        .select('id')
        .maybeSingle()

      if (!pendingInvErr && newPendingInvoice) {
        newlyCreatedPendingInvoiceId = newPendingInvoice.id;
        const invoiceItemsToInsert = servicesData.map((s: any) => ({
          invoice_id: newPendingInvoice.id,
          service_name: (s.medical_services as any)?.name || 'Consulta Médica Veterinaria',
          unit_price: Number(s.price_snapshot),
          quantity: 1,
          total_price: Number(s.price_snapshot),
          item_type: 'service',
        }))

        await admin.from('invoice_items').insert(
          invoiceItemsToInsert.length > 0
            ? invoiceItemsToInsert
            : [
                {
                  invoice_id: newPendingInvoice.id,
                  service_name: 'Atención Médica Veterinaria',
                  unit_price: realTotal,
                  quantity: 1,
                  total_price: realTotal,
                  item_type: 'service',
                },
              ]
        )
      }
    } else if (existingInvoice.status === 'pending') {
      await admin
        .from('invoices')
        .update({ subtotal: realTotal, total: realTotal })
        .eq('id', existingInvoice.id)
    }

    const isTesterUser = profile.is_tester === true || profile.role === 'superadmin'

    if (isTesterUser || realTotalCents === 0) {
      return { success: true, isTester: true, amount: realTotal, currency: 'eur' }
    }

    // Crear PaymentIntent con dynamic payment methods
    let paymentIntent;
    try {
      const stripe = getStripeClient()
      paymentIntent = await stripe.paymentIntents.create(
        {
          amount: realTotalCents,
          currency: (process.env.STRIPE_CURRENCY ?? 'eur').toLowerCase(),
          automatic_payment_methods: { enabled: true },
          metadata: {
            appointment_id: appt.id,
            owner_id: profile.id,
            vet_id: appt.vet_id,
          },
        },
        { timeout: 8000 }
      )
    } catch (stripeErr: any) {
      console.error('[createBookingPaymentIntent] Stripe error:', stripeErr.message)
      if (newlyCreatedPendingInvoiceId) {
        console.log('[createBookingPaymentIntent] Rolling back orphan pending invoice:', newlyCreatedPendingInvoiceId);
        await admin.from('invoice_items').delete().eq('invoice_id', newlyCreatedPendingInvoiceId);
        await admin.from('invoices').delete().eq('id', newlyCreatedPendingInvoiceId);
      }
      return { success: false, error: 'Error de red o timeout al conectar con Stripe' }
    }

    if (!paymentIntent.client_secret) {
      console.error('[createBookingPaymentIntent] PaymentIntent created without client_secret')
      return { success: false, error: 'Error interno al preparar el pago' }
    }

    return {
      success: true,
      clientSecret: paymentIntent.client_secret,
      amount: realTotal,
      currency: paymentIntent.currency,
      isTester: false,
    }
  } catch (err: any) {
    console.error('[createBookingPaymentIntent] Error:', err.message)
    return { success: false, error: 'Error al inicializar la sesión de pago' }
  }
}
