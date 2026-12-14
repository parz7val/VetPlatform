'use client'

import { Printer, X, FileText, CheckCircle2, AlertTriangle, AlertCircle } from 'lucide-react'

import type { Invoice, InvoiceItem } from '@/types'
export type { Invoice, InvoiceItem }

export interface PremiumReceiptProps {
  invoice: Invoice | null
  onClose?: () => void
}

import { formatCurrency } from '@/lib/utils/currency'
import { formatDateTime } from '@/lib/utils/date'

export default function PremiumReceipt({ invoice, onClose }: PremiumReceiptProps) {
  if (!invoice) return null

  // Mapeos y coerciones estrictas
  const subtotal = Math.round(Number(invoice.subtotal ?? 0) * 100) / 100
  const taxAmount = Math.round(Number(invoice.tax_amount ?? 0) * 100) / 100
  const total = Math.round(Number(invoice.total ?? 0) * 100) / 100
  const items = invoice.invoice_items ?? []

  const dateStr = formatDateTime(invoice.created_at)

  // Perfiles de negocio
  const vetName = invoice.profiles?.full_name ?? 'Veterinario Independiente'
  const vetEmail = invoice.profiles?.email ?? 'correo@example.com'
  const vetPhone = invoice.profiles?.phone ?? '—'

  const ownerName = invoice.appointments?.profiles?.full_name ?? 'Cliente Directo'
  const ownerEmail = invoice.appointments?.profiles?.email ?? '—'
  
  const petName = invoice.appointments?.pets?.name ?? 'Mascota'
  const petSpecies = invoice.appointments?.pets?.species === 'dog' ? 'Perro' : invoice.appointments?.pets?.species === 'cat' ? 'Gato' : 'Mascota'
  const petBreed = invoice.appointments?.pets?.breed ?? 'Mestizo'

  const handlePrint = () => {
    window.print()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto print:absolute print:inset-0 print:p-0 print:bg-white print:z-0">
      {/* Backdrop overlay */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-300 print:hidden"
      />

      {/* Modal Card */}
      <div className="relative bg-white rounded-3xl shadow-xl border border-slate-100 max-w-xl w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200 print:border-none print:shadow-none print:rounded-none print:max-w-full">
        
        {/* Toolbar superior (print:hidden) */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-50 border-b border-slate-100 print:hidden">
          <div className="flex items-center gap-2 text-slate-800">
            <FileText size={18} className="text-blue-600" />
            <span className="font-bold text-xs">Comprobante de Atención</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 hover:text-slate-900 border border-slate-200 rounded-lg text-xs font-semibold cursor-pointer transition-colors shadow-2xs"
            >
              <Printer size={13} />
              <span>Imprimir</span>
            </button>
            {onClose && (
              <button
                onClick={onClose}
                className="p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 rounded-lg border-none bg-transparent cursor-pointer transition-colors"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        {/* Content (factura física) */}
        <div className="p-8 space-y-6 relative print:p-0 print:m-0">
          
          {/* Sello de PAGADO */}
          {invoice.status === 'paid' && (
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 border-8 border-emerald-500/15 text-emerald-500/15 text-6xl font-black px-6 py-3 rounded-2xl uppercase tracking-widest select-none pointer-events-none -rotate-12 transform">
              Pagado
            </div>
          )}

          {/* Sello de CANCELADO */}
          {invoice.status === 'cancelled' && (
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 border-8 border-rose-500/15 text-rose-500/15 text-6xl font-black px-6 py-3 rounded-2xl uppercase tracking-widest select-none pointer-events-none -rotate-12 transform">
              Anulada
            </div>
          )}

          {/* Cabecera / Identidad */}
          <div className="flex justify-between items-start border-b border-slate-100 pb-5 gap-4">
            <div>
              <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400">Veterinario Tratante</span>
              <h2 className="text-base font-extrabold text-slate-950 mt-0.5">{vetName}</h2>
              <div className="text-[11px] text-slate-500 space-y-0.5 mt-1">
                <p>Email: {vetEmail}</p>
                <p>Teléfono: {vetPhone}</p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400">Folio N°</span>
              <div className="text-lg font-black text-blue-700 mt-0.5" style={{ fontFamily: 'var(--vp-font-display)' }}>
                {invoice.invoice_number != null
                  ? `#${invoice.invoice_number.toString().padStart(4, '0')}`
                  : <span style={{ color: '#f59e0b', fontStyle: 'italic' }}>Borrador</span>}
              </div>
              <p className="text-[10px] text-slate-400 mt-1">{dateStr}</p>
            </div>
          </div>

          {/* Bloque de Clientes (Tutor y Mascota) */}
          <div className="grid grid-cols-2 gap-6 bg-slate-50/50 rounded-2xl p-4 border border-slate-100 print:bg-white print:border-slate-200">
            <div>
              <span className="text-[9px] uppercase font-bold tracking-wider text-slate-400 block">Propietario (Tutor)</span>
              <span className="text-xs font-bold text-slate-800 block mt-1">{ownerName}</span>
              <span className="text-[10px] text-slate-500 block mt-0.5">{ownerEmail}</span>
            </div>
            <div>
              <span className="text-[9px] uppercase font-bold tracking-wider text-slate-400 block">Paciente Mascota</span>
              <span className="text-xs font-bold text-slate-800 block mt-1">{petName}</span>
              <span className="text-[10px] text-slate-500 block mt-0.5">
                {petSpecies} — {petBreed}
              </span>
            </div>
          </div>

          {/* Listado de Ítems */}
          <div className="space-y-2.5">
            <span className="text-[9px] uppercase font-bold tracking-wider text-slate-400 block">Desglose de Servicios</span>
            <div className="border border-slate-100 rounded-2xl overflow-hidden print:border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/50 border-b border-slate-100 text-[9px] uppercase tracking-wider text-slate-400 font-bold print:bg-white print:border-slate-200">
                    <th className="px-4 py-2.5">Descripción / Concepto</th>
                    <th className="px-4 py-2.5 text-center">Cant.</th>
                    <th className="px-4 py-2.5 text-right">Unitario</th>
                    <th className="px-4 py-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 text-slate-700">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-slate-400 italic">
                        No hay servicios detallados en este comprobante
                      </td>
                    </tr>
                  ) : (
                    items.map(item => {
                      const qty = item.quantity ?? 1
                      const uPrice = Math.round(Number(item.unit_price ?? 0) * 100) / 100
                      const tPrice = Math.round(Number(item.total_price ?? 0) * 100) / 100

                      return (
                        <tr key={item.id} className="hover:bg-slate-50/20">
                          <td className="px-4 py-3 font-semibold text-slate-800">
                            {item.service_name}
                          </td>
                          <td className="px-4 py-3 text-center text-slate-500">
                            {qty}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-600">
                            {formatCurrency(uPrice)}
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-slate-900">
                            {formatCurrency(tPrice)}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totales */}
          <div className="flex justify-between items-start pt-3 border-t border-slate-100 gap-4">
            <div className="text-[10px] text-slate-400 flex items-start gap-1">
              {invoice.status === 'paid' ? (
                <>
                  <CheckCircle2 size={12} className="text-emerald-500 shrink-0 mt-0.5" />
                  <span className="text-emerald-700 font-medium">Comprobante solventado y conciliado.</span>
                </>
              ) : invoice.status === 'cancelled' ? (
                <>
                  <AlertCircle size={12} className="text-rose-500 shrink-0 mt-0.5" />
                  <span className="text-rose-700 font-medium">Factura anulada. No sujeta a cobro.</span>
                </>
              ) : (
                <>
                  <AlertTriangle size={12} className="text-amber-500 shrink-0 mt-0.5" />
                  <span className="text-amber-700 font-medium">Factura pendiente de pago por el tutor.</span>
                </>
              )}
            </div>
            <div className="w-48 text-xs space-y-1.5">
              <div className="flex justify-between text-slate-550">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-550">
                <span>Impuesto / IVA</span>
                <span>{formatCurrency(taxAmount)}</span>
              </div>
              <div className="flex justify-between text-sm font-extrabold text-slate-950 border-t border-slate-100 pt-1.5">
                <span>Total</span>
                <span className="text-blue-800" style={{ fontFamily: 'var(--vp-font-display)' }}>
                  {formatCurrency(total)}
                </span>
              </div>
            </div>
          </div>
          
        </div>
      </div>
    </div>
  )
}
