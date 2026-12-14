import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { formatDate } from '@/lib/utils/date'

export function exportSingleCSV(inv: any) {
  const appt = inv.appointments as any
  const petData = Array.isArray(appt?.pets) ? appt.pets[0] : appt?.pets
  const profileData = Array.isArray(appt?.profiles) ? appt.profiles[0] : appt?.profiles
  
  const petName = petData?.name ?? '—'
  const ownerName = profileData?.full_name ?? '—'
  
  const header = ['Ítem', 'Tipo', 'Cantidad', 'Precio Unitario (€)', 'Total (€)']
  const rows = (inv.invoice_items ?? []).map((item: any) => [
    item.service_name || '—',
    item.item_type || '—',
    item.quantity ?? 1,
    Number(item.unit_price).toFixed(2),
    Number(item.total_price).toFixed(2),
  ])

  const metaRows = [
    ['Factura N°', `F-${String(inv.invoice_number).padStart(4, '0')}`],
    ['Fecha', formatDate(inv.created_at, 'short') || '—'],
    ['Cliente', ownerName],
    ['Paciente', petName],
    ['Subtotal (€)', Number(inv.subtotal).toFixed(2)],
    ['Impuestos (€)', Number(inv.tax_amount).toFixed(2)],
    ['Total (€)', Number(inv.total).toFixed(2)],
  ]

  let csvContent = metaRows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
  csvContent += '\n\n'
  csvContent += [header, ...rows].map(r => r.map((c: any) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')

  const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `factura-F-${String(inv.invoice_number).padStart(4, '0')}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export function exportInvoicePDF(inv: any, clinicName: string = 'VetPlatform Clínica Veterinaria') {
  const doc = new jsPDF()
  
  const appt = inv.appointments as any
  const petData = Array.isArray(appt?.pets) ? appt.pets[0] : appt?.pets
  const profileData = Array.isArray(appt?.profiles) ? appt.profiles[0] : appt?.profiles

  const ownerName = profileData?.full_name ?? '—'
  const petName = petData?.name ?? '—'
  const petSpecies = petData?.species ?? ''
  const petBreed = petData?.breed ?? ''
  const petFull = petName !== '—' ? `${petName}${petSpecies ? ` - ${petSpecies}` : ''}${petBreed ? ` (${petBreed})` : ''}` : '—'
  const invoiceNum = `F-${String(inv.invoice_number).padStart(4, '0')}`
  const dateStr = formatDate(inv.created_at, 'short') || '—'
  
  // Header
  doc.setFontSize(20)
  doc.setTextColor(40, 40, 40)
  doc.text('FACTURA', 14, 22)
  
  doc.setFontSize(10)
  doc.setTextColor(100, 100, 100)
  doc.text(clinicName, 14, 30)
  
  // Invoice details (Top Right)
  doc.setFontSize(10)
  doc.setTextColor(40, 40, 40)
  doc.text(`Factura N°: ${invoiceNum}`, 140, 22)
  doc.text(`Fecha: ${dateStr}`, 140, 28)
  doc.text(`Estado: ${inv.status.toUpperCase()}`, 140, 34)

  // Divider
  doc.setDrawColor(220, 220, 220)
  doc.line(14, 40, 196, 40)

  // Client & Patient info
  doc.setFontSize(12)
  doc.setTextColor(40, 40, 40)
  doc.text('Datos del Cliente', 14, 50)
  doc.text('Datos del Paciente', 105, 50)

  doc.setFontSize(10)
  doc.setTextColor(100, 100, 100)
  doc.text(`Nombre: ${ownerName}`, 14, 58)
  
  doc.text(`Nombre: ${petFull}`, 105, 58)
  
  if (inv.medical_record_id) {
    doc.setTextColor(0, 102, 204)
    doc.text(`Registro Clínico: Ref-${inv.medical_record_id.substring(0,6).toUpperCase()}`, 105, 64)
    doc.text(`Recetas emitidas: ${inv.recipes_count}`, 105, 70)
    // In a real PDF, we could add doc.link(...) but a text reference is fine for physical/flat PDF.
    doc.setTextColor(100, 100, 100)
  }

  // Table
  const tableData = (inv.invoice_items ?? []).map((item: any) => [
    item.service_name || '—',
    item.item_type || '—',
    item.quantity?.toString() ?? '1',
    `${Number(item.unit_price).toFixed(2)} €`,
    `${Number(item.total_price).toFixed(2)} €`
  ])

  autoTable(doc, {
    startY: 85,
    head: [['Descripción / Servicio', 'Tipo', 'Cant.', 'Precio Unit.', 'Total']],
    body: tableData,
    theme: 'striped',
    headStyles: { fillColor: [240, 240, 240], textColor: [40, 40, 40], fontStyle: 'bold' },
    styles: { fontSize: 10, cellPadding: 5 },
    columnStyles: {
      2: { halign: 'center' },
      3: { halign: 'right' },
      4: { halign: 'right' }
    }
  })

  const finalY = (doc as any).lastAutoTable.finalY || 85

  // Summary
  doc.setFontSize(10)
  doc.setTextColor(100, 100, 100)
  doc.text('Subtotal:', 140, finalY + 15)
  doc.text('Impuestos:', 140, finalY + 22)
  
  doc.setFontSize(12)
  doc.setTextColor(40, 40, 40)
  doc.text('Total:', 140, finalY + 32)

  // Values
  doc.setFontSize(10)
  doc.text(`${Number(inv.subtotal).toFixed(2)} €`, 190, finalY + 15, { align: 'right' })
  doc.text(`${Number(inv.tax_amount).toFixed(2)} €`, 190, finalY + 22, { align: 'right' })
  
  doc.setFontSize(12)
  doc.setTextColor(240, 98, 146) // Coralish pink
  doc.text(`${Number(inv.total).toFixed(2)} €`, 190, finalY + 32, { align: 'right' })

  // Footer
  doc.setFontSize(9)
  doc.setTextColor(150, 150, 150)
  doc.text('Generado a través de VetPlatform', 105, 280, { align: 'center' })

  doc.save(`factura-F-${String(inv.invoice_number).padStart(4, '0')}.pdf`)
}
