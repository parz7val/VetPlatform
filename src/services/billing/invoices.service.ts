import { createAdminClient } from '@/lib/supabase/admin'
import { authenticateVet } from './billing-helpers'

/**
 * Genera atómicamente la cabecera y líneas de detalle de una factura.
 * Incluye bucle de retry (3 intentos) contra condiciones de carrera en invoice_number.
 */
export async function generateInvoiceFromAppointment(appointmentId: string) {
  try {
    const { vetId, admin } = await authenticateVet()

    if (!appointmentId || typeof appointmentId !== 'string') {
      return { success: false, error: 'ID de cita inválido' }
    }

    const { data: appointment, error: appErr } = await admin
      .from('appointments')
      .select('id, vet_id, owner_id, status')
      .eq('id', appointmentId)
      .maybeSingle()

    if (appErr || !appointment) return { success: false, error: 'Cita no encontrada' }
    if (appointment.status === 'expired') return { success: false, error: 'No se puede generar factura para una cita expirada (No-Show)' }
    if (appointment.vet_id !== vetId) return { success: false, error: 'Acceso denegado: la cita está asignada a otro veterinario' }

    const { data: existingInvoice } = await admin
      .from('invoices')
      .select('id')
      .eq('appointment_id', appointmentId)
      .maybeSingle()

    if (existingInvoice) return { success: false, error: 'Ya existe una factura asociada a esta cita' }

    const { data: appServices, error: servErr } = await admin
      .from('appointment_services')
      .select('price_snapshot, medical_services(name)')
      .eq('appointment_id', appointmentId)

    if (servErr || !appServices || appServices.length === 0) {
      return { success: false, error: 'No se encontraron servicios asociados a esta cita para facturar' }
    }

    let subtotalCents = 0
    const items = appServices.map((row: any) => {
      const price = Number(row.price_snapshot)
      subtotalCents += Math.round(price * 100)
      return { name: row.medical_services?.name || 'Servicio clínico', price }
    })
    const total = subtotalCents / 100

    // Bucle de retry anti-carrera para invoice_number (hasta 3 intentos)
    let invoiceId = null
    let finalInvoiceNumber = 0
    let lastError: any = null

    for (let attempt = 1; attempt <= 3; attempt++) {
      const { data: maxInv, error: maxErr } = await admin
        .from('invoices')
        .select('invoice_number')
        .eq('vet_id', vetId)
        .order('invoice_number', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (maxErr) {
        lastError = maxErr
        continue
      }

      const nextNumber = maxInv ? maxInv.invoice_number + 1 : 1

      const { data: inserted, error: insertErr } = await admin
        .from('invoices')
        .insert({
          appointment_id: appointmentId,
          vet_id: vetId,
          invoice_number: nextNumber,
          status: 'pending',
          subtotal: total,
          tax_amount: 0,
          total,
        })
        .select('id, invoice_number')
        .maybeSingle()

      if (insertErr) {
        lastError = insertErr
        if (insertErr.code === '23505' && insertErr.message.includes('unique_vet_invoice_number')) {
          console.warn(`[generateInvoiceFromAppointment] Choque de concurrencia detectado en intento ${attempt}. Reintentando...`)
          continue
        }
        break
      }

      if (inserted) {
        invoiceId = inserted.id
        finalInvoiceNumber = inserted.invoice_number
        break
      }
    }

    if (!invoiceId) {
      const errorMsg =
        lastError?.code === '23505'
          ? 'Conflicto transaccional al generar el secuencial de factura. Por favor, inténtelo de nuevo.'
          : lastError?.message || 'Error desconocido al crear la cabecera de la factura'
      return { success: false, error: errorMsg }
    }

    const itemsToInsert = items.map((item) => ({
      invoice_id: invoiceId,
      service_name: item.name,
      unit_price: item.price,
      quantity: 1,
      total_price: item.price,
      item_type: 'service',
    }))

    const { error: bulkErr } = await admin.from('invoice_items').insert(itemsToInsert)

    if (bulkErr) {
      console.error('[generateInvoiceFromAppointment] Error al insertar ítems, haciendo rollback:', bulkErr)
      await admin.from('invoices').delete().eq('id', invoiceId).eq('vet_id', vetId)
      return { success: false, error: `Error al crear líneas de factura: ${bulkErr.message}` }
    }

    return {
      success: true,
      data: {
        invoice_id: invoiceId,
        invoice_number: finalInvoiceNumber,
        total,
        items_count: itemsToInsert.length,
      },
    }
  } catch (err: any) {
    console.error('[generateInvoiceFromAppointment] Error:', err)
    return { success: false, error: err.message || 'Error interno del servidor' }
  }
}

/**
 * Retorna KPIs, datos de gráficos y listado de facturas para la página de Facturación.
 * Usa join en memoria de medical_records para asociar informes a facturas.
 */
export async function getVetBillingData(vetId: string) {
  try {
    const { vetId: authVetId } = await authenticateVet()
    if (authVetId !== vetId) {
      return { success: false, error: 'No autorizado para ver facturación de otro veterinario' }
    }

    const admin = createAdminClient()
    const { data: invoices, error: invErr } = await admin
      .from('invoices')
      .select(`
        id,
        invoice_number,
        status,
        subtotal,
        tax_amount,
        total,
        created_at,
        appointments (
          id,
          appointment_date,
          pets:pets ( id, name, species, breed, photo_url ),
          profiles:profiles!appointments_owner_id_fkey ( full_name, avatar_url )
        ),
        invoice_items ( id, service_name, unit_price, quantity, total_price, item_type )
      `)
      .eq('vet_id', vetId)
      .order('created_at', { ascending: false })

    if (invErr) throw invErr

    const { data: medRecords } = await admin
      .from('medical_records')
      .select('id, pet_id, visit_date, medications')
      .eq('vet_id', vetId)

    const invoicesWithMed = (invoices ?? []).map((inv) => {
      const appt = inv.appointments as any
      let medical_record_id = null
      let recipes_count = 0

      if (appt && appt.pets && appt.appointment_date && medRecords) {
        const dateStr = appt.appointment_date.split('T')[0]
        const matched = medRecords.find(
          (m) => m.pet_id === appt.pets.id && Boolean(m.visit_date && m.visit_date.startsWith(dateStr))
        )
        if (matched) {
          medical_record_id = matched.id
          recipes_count =
            matched.medications && Array.isArray(matched.medications)
              ? matched.medications.length
              : 0
        }
      }

      return { ...inv, medical_record_id, recipes_count }
    })

    return { success: true, data: { invoices: invoicesWithMed } }
  } catch (err: any) {
    console.error('[getVetBillingData] Error:', err)
    return { success: false, error: err.message || 'Error interno del servidor' }
  }
}
