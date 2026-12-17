import { createAdminClient } from '@/lib/supabase/admin'

type AdminClient = ReturnType<typeof createAdminClient>

export interface AppointmentServiceSnapshot {
  price_snapshot: number | string
  medical_services?: { name?: string | null; is_active?: boolean | null } | null
}

export interface ExistingInvoiceSummary {
  id: string
  invoice_number?: number
  status: string
}

/**
 * Construye los renglones `invoice_items` a partir de los snapshots de servicios de la cita.
 */
export function buildAppointmentInvoiceItems(
  invoiceId: string,
  servicesData: AppointmentServiceSnapshot[],
  fallbackTotal: number
) {
  if (servicesData.length === 0) {
    return [
      {
        invoice_id: invoiceId,
        service_name: 'Atención Médica Veterinaria',
        unit_price: fallbackTotal,
        quantity: 1,
        total_price: fallbackTotal,
        item_type: 'service',
      },
    ]
  }

  return servicesData.map((s) => ({
    invoice_id: invoiceId,
    service_name: s.medical_services?.name || 'Consulta Médica Veterinaria',
    unit_price: Number(s.price_snapshot),
    quantity: 1,
    total_price: Number(s.price_snapshot),
    item_type: 'service',
  }))
}

/**
 * Recupera la factura asociada a una cita si ya existe.
 */
export async function findAppointmentInvoice(
  admin: AdminClient,
  appointmentId: string
): Promise<ExistingInvoiceSummary | null> {
  try {
    const invQuery = admin.from('invoices')
    if (invQuery && typeof invQuery.select === 'function') {
      const { data: found } = await invQuery
        .select('id, invoice_number, status')
        .eq('appointment_id', appointmentId)
        .maybeSingle()
      return found ?? null
    }
  } catch {
    return null
  }
  return null
}

/**
 * Crea o actualiza a `paid` una factura para flujos simulados (tester / importe $0).
 */
export async function upsertPaidAppointmentInvoice(
  admin: AdminClient,
  params: {
    appointmentId: string
    vetId: string
    realTotal: number
    servicesData: AppointmentServiceSnapshot[]
    existingInvoice: ExistingInvoiceSummary | null
  }
): Promise<{ success: true; invoiceId: string } | { success: false; error: string }> {
  const { appointmentId, vetId, realTotal, servicesData, existingInvoice } = params

  if (existingInvoice) {
    const { data: updatedInv, error: invUpdateErr } = await admin
      .from('invoices')
      .update({ status: 'paid' })
      .eq('id', existingInvoice.id)
      .select('id')
      .single()

    if (invUpdateErr || !updatedInv) {
      console.error('[invoice-drafts] Error updating invoice in test mode:', invUpdateErr)
      return { success: false, error: 'Error al actualizar la factura existente' }
    }
    return { success: true, invoiceId: updatedInv.id }
  }

  let retries = 3
  let newInvoice: { id: string } | null = null
  let invCreateErr: unknown = null

  while (retries > 0) {
    const { data: maxInv } = await admin
      .from('invoices')
      .select('invoice_number')
      .eq('vet_id', vetId)
      .order('invoice_number', { ascending: false })
      .limit(1)
      .maybeSingle()

    const currentNextNumber = (maxInv?.invoice_number || 0) + 1

    const { data: createdInvoice, error } = await admin
      .from('invoices')
      .insert({
        appointment_id: appointmentId,
        vet_id: vetId,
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
        retries--
        continue
      }
      invCreateErr = error
      break
    }
    newInvoice = createdInvoice
    break
  }

  if (invCreateErr || !newInvoice) {
    console.error('[invoice-drafts] Error creating invoice in test mode:', invCreateErr)
    return { success: false, error: 'Error al generar la factura' }
  }

  const { error: itemErr } = await admin
    .from('invoice_items')
    .insert(buildAppointmentInvoiceItems(newInvoice.id, servicesData, realTotal))

  if (itemErr) {
    console.error('[invoice-drafts] Error creating invoice details, rolling back:', itemErr)
    await admin.from('invoices').delete().eq('id', newInvoice.id).eq('vet_id', vetId)
    return { success: false, error: 'Error al registrar detalles de la factura' }
  }

  return { success: true, invoiceId: newInvoice.id }
}

/**
 * Asegura una factura preliminar en estado `pending` antes de invocar a Stripe.
 * Devuelve su ID solo si fue creada en esta llamada (para poder hacer rollback si Stripe falla).
 */
export async function ensurePendingAppointmentInvoice(
  admin: AdminClient,
  params: {
    appointmentId: string
    vetId: string
    realTotal: number
    servicesData: AppointmentServiceSnapshot[]
    existingInvoice: ExistingInvoiceSummary | null
    syncExistingPendingTotal?: boolean
  }
): Promise<string | null> {
  const { appointmentId, vetId, realTotal, servicesData, existingInvoice, syncExistingPendingTotal } = params

  if (existingInvoice) {
    if (syncExistingPendingTotal && existingInvoice.status === 'pending') {
      await admin
        .from('invoices')
        .update({ subtotal: realTotal, total: realTotal })
        .eq('id', existingInvoice.id)
    }
    return null
  }

  const insertSelect = admin
    .from('invoices')
    .insert({
      appointment_id: appointmentId,
      vet_id: vetId,
      status: 'pending',
      subtotal: realTotal,
      tax_amount: 0,
      total: realTotal,
    })
    .select('id') as any

  const { data: newPendingInvoice, error: pendingInvErr } =
    typeof insertSelect.maybeSingle === 'function'
      ? await insertSelect.maybeSingle()
      : await insertSelect.single()

  if (pendingInvErr || !newPendingInvoice) {
    return null
  }

  await admin
    .from('invoice_items')
    .insert(buildAppointmentInvoiceItems(newPendingInvoice.id, servicesData, realTotal))

  return newPendingInvoice.id
}

/**
 * Revierte una factura preliminar `pending` recién creada si la pasarela Stripe falla o expira.
 */
export async function rollbackPendingInvoice(admin: AdminClient, invoiceId: string | null): Promise<void> {
  if (!invoiceId) return
  await admin.from('invoice_items').delete().eq('invoice_id', invoiceId)
  await admin.from('invoices').delete().eq('id', invoiceId)
}
