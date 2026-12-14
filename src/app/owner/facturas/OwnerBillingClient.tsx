'use client'

import { useState } from 'react'
import { FileText, Clock, CheckCircle2, ShieldAlert, FlaskConical } from 'lucide-react'
import PremiumReceipt from '@/components/shared/PremiumReceipt'

import { formatCurrency } from '@/lib/utils/currency'
import type { Invoice } from '@/types'

interface OwnerBillingClientProps {
  initialInvoices: Invoice[]
  isTester?: boolean
}

export default function OwnerBillingClient({ initialInvoices, isTester = false }: OwnerBillingClientProps) {
  const [invoices] = useState<Invoice[]>(initialInvoices)
  const [viewReceiptInvoice, setViewReceiptInvoice] = useState<Invoice | null>(null)

  // Separar facturas en Pendientes e Historial (Pagadas / Anuladas)
  const pendingInvoices = invoices.filter(inv => inv.status === 'pending')
  const historyInvoices = invoices.filter(inv => inv.status === 'paid' || inv.status === 'cancelled')

  // Calcular métricas
  const totalPending = pendingInvoices.reduce((sum, inv) => sum + Math.round(Number(inv.total) * 100) / 100, 0)
  const totalPaid = historyInvoices
    .filter(inv => inv.status === 'paid')
    .reduce((sum, inv) => sum + Math.round(Number(inv.total) * 100) / 100, 0)

  return (
    <div className="space-y-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      
      {/* Cabecera / Intro */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-100 pb-5 print:hidden">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900" style={{ fontFamily: 'var(--vp-font-display)' }}>
              Mis Cuentas y Facturas
            </h1>

            {/* Badge de Tester */}
            {isTester && (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200/70 flex items-center gap-1.5 shadow-2xs">
                <FlaskConical size={14} className="text-indigo-600 shrink-0" />
                <span>Modo Tester Activo</span>
              </span>
            )}
          </div>

          <p className="text-sm text-slate-500 mt-1">
            Consulta los cobros de tus citas, revisa saldos pendientes y descarga comprobantes de atención.
          </p>
        </div>
      </div>

      {/* Banner Informativo de Tester (Visible solo si el usuario es Tester) */}
      {isTester && (
        <div className="bg-gradient-to-r from-indigo-50/90 via-purple-50/50 to-slate-50 border border-indigo-200/60 rounded-2xl p-4 shadow-2xs flex items-start gap-3.5 print:hidden">
          <div className="w-9 h-9 rounded-xl bg-indigo-100/80 text-indigo-700 flex items-center justify-center shrink-0 mt-0.5">
            <FlaskConical size={18} />
          </div>
          <div className="flex-1 text-xs text-indigo-950 leading-relaxed">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-indigo-900 text-sm">Entorno de Pruebas (Tester Sandbox)</span>
              <span className="bg-indigo-100 text-indigo-800 text-[10px] font-bold px-2 py-0.5 rounded-md">
                Bypass de Pasarela
              </span>
            </div>
            <p className="mt-1 text-indigo-900/80">
              Tu usuario cuenta con privilegios de <strong>Tester</strong>. Todos los cobros y conciliaciones simulados omiten los cargos bancarios reales en Stripe y generan comprobantes de atención inmediatos sin costo financiero.
            </p>
          </div>
        </div>
      )}

      {/* Tarjetas de Métricas Rápidas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 print:hidden">
        {/* Total Pendiente */}
        <div className="bg-white rounded-2xl border border-slate-100 p-6 flex items-center gap-5 hover:shadow-xs transition-shadow">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Clock size={24} />
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">Por Pagar / Saldos Pendientes</span>
            <span className="text-2xl font-black text-slate-950 mt-0.5 block" style={{ fontFamily: 'var(--vp-font-display)' }}>
              {formatCurrency(totalPending)}
            </span>
          </div>
        </div>

        {/* Total Histórico Pagado */}
        <div className="bg-white rounded-2xl border border-slate-100 p-6 flex items-center gap-5 hover:shadow-xs transition-shadow">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 size={24} />
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">Total Histórico Solventado</span>
            <span className="text-2xl font-black text-slate-950 mt-0.5 block" style={{ fontFamily: 'var(--vp-font-display)' }}>
              {formatCurrency(totalPaid)}
            </span>
          </div>
        </div>
      </div>

      {/* Layout Doble Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 print:hidden">
        
        {/* Panel Izquierdo: Saldos Pendientes */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Saldos Pendientes ({pendingInvoices.length})
            </h2>
          </div>

          {pendingInvoices.length === 0 ? (
            <div className="bg-slate-50/50 rounded-2xl border border-dashed border-slate-200 p-10 text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 size={24} />
              </div>
              <h3 className="font-bold text-slate-800 text-sm">¡Estás al día!</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                No tienes cuentas pendientes de pago con tus veterinarios independientes en este momento.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {pendingInvoices.map(invoice => {
                const vetName = invoice.profiles?.full_name ?? 'Veterinario Tratante'
                const petName = invoice.appointments?.pets?.name ?? 'Mascota'
                const dateStr = new Date(invoice.created_at).toLocaleDateString('es-ES', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric'
                })

                return (
                  <div 
                    key={invoice.id} 
                    className="bg-white border border-slate-100 hover:border-amber-200 rounded-2xl p-5 shadow-2xs hover:shadow-xs transition-all space-y-4 relative group"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <span 
                          onClick={() => setViewReceiptInvoice(invoice)}
                          className="font-bold text-blue-600 hover:text-blue-800 hover:underline text-xs cursor-pointer"
                          style={{ fontFamily: 'var(--vp-font-display)' }}
                        >
                          Folio #{invoice.invoice_number != null ? invoice.invoice_number.toString().padStart(4, '0') : 'Borrador'}
                        </span>
                        <h4 className="text-sm font-extrabold text-slate-900 mt-1">{vetName}</h4>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Emitida el {dateStr} — Paciente: <strong className="text-slate-700">{petName}</strong>
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-black text-amber-700 block" style={{ fontFamily: 'var(--vp-font-display)' }}>
                          {formatCurrency(Math.round(Number(invoice.total) * 100) / 100)}
                        </span>
                        <span className="inline-block text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-200/50 rounded-md px-1.5 py-0.5 mt-1.5">
                          Por Pagar
                        </span>
                      </div>
                    </div>

                    <div className="border-t border-slate-50 pt-3 flex items-center justify-between gap-4">
                      <div className="text-[10px] text-slate-400 flex items-center gap-1.5 max-w-[200px] sm:max-w-xs">
                        <ShieldAlert size={12} className="text-amber-500 shrink-0" />
                        <span>Paga directamente al profesional para registrar la conciliación.</span>
                      </div>
                      <button
                        onClick={() => setViewReceiptInvoice(invoice)}
                        className="text-[11px] font-bold text-blue-600 hover:text-blue-800 hover:bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
                      >
                        <FileText size={12} />
                        <span>Ver Recibo</span>
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Panel Derecho: Historial de Pagos */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Historial de Pagos ({historyInvoices.length})
            </h2>
          </div>

          {historyInvoices.length === 0 ? (
            <div className="bg-slate-50/50 rounded-2xl border border-dashed border-slate-200 p-10 text-center">
              <div className="w-12 h-12 rounded-full bg-slate-50 text-slate-400 flex items-center justify-center mx-auto mb-3">
                <FileText size={24} />
              </div>
              <h3 className="font-semibold text-slate-700 text-sm">Sin historial de pagos</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                Tus comprobantes de citas pagadas o canceladas se almacenarán aquí una vez conciliados.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {historyInvoices.map(invoice => {
                const vetName = invoice.profiles?.full_name ?? 'Veterinario Tratante'
                const petName = invoice.appointments?.pets?.name ?? 'Mascota'
                const dateStr = new Date(invoice.created_at).toLocaleDateString('es-ES', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric'
                })

                return (
                  <div 
                    key={invoice.id} 
                    className="bg-white border border-slate-50 rounded-2xl p-4 shadow-2xs hover:shadow-xs transition-all flex items-center justify-between gap-4 group"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setViewReceiptInvoice(invoice)}
                          className="font-bold text-blue-600 hover:text-blue-800 hover:underline text-xs bg-transparent border-none p-0 cursor-pointer"
                          style={{ fontFamily: 'var(--vp-font-display)' }}
                        >
                          #{invoice.invoice_number != null ? invoice.invoice_number.toString().padStart(4, '0') : 'Borrador'}
                        </button>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md border ${
                          invoice.status === 'paid'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                            : 'bg-rose-50 text-rose-700 border-rose-100'
                        }`}>
                          {invoice.status === 'paid' ? 'Pagado' : 'Anulada'}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-800 mt-1 truncate max-w-[180px] sm:max-w-xs">{vetName}</h4>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        {dateStr} — Mascota: {petName}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className="text-xs font-bold text-slate-900 block" style={{ fontFamily: 'var(--vp-font-display)' }}>
                          {formatCurrency(Math.round(Number(invoice.total) * 100) / 100)}
                        </span>
                      </div>
                      <button
                        onClick={() => setViewReceiptInvoice(invoice)}
                        title="Ver Comprobante de Pago"
                        className="p-1.5 text-slate-450 hover:text-slate-800 hover:bg-slate-50 border border-slate-200 rounded-lg transition-all cursor-pointer shadow-2xs"
                      >
                        <FileText size={13} />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

      </div>

      {/* ── VISOR DE COMPROBANTE DE ATENCIÓN (IMPRIMIBLE) ── */}
      {viewReceiptInvoice && (
        <PremiumReceipt
          invoice={viewReceiptInvoice}
          onClose={() => setViewReceiptInvoice(null)}
        />
      )}

    </div>
  )
}
