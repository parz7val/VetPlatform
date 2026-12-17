'use client'

import { useState, useMemo } from 'react'
import dynamic from 'next/dynamic'
import { TrendingUp, TrendingDown, FileText, Clock, Download, ChevronDown, ChevronUp, Receipt, Calendar } from 'lucide-react'
import PageHeader from '@/components/shared/PageHeader'
import Avatar from '@/components/shared/Avatar'
import { exportSingleCSV, exportInvoicePDF } from './ExportUtils'
// ── Recharts — lazy loaded via wrapper component ──────────────
const BillingLineChart = dynamic(() => import('./BillingCharts').then(m => m.BillingLineChart), { ssr: false })
const BillingPieChart  = dynamic(() => import('./BillingCharts').then(m => m.BillingPieChart), { ssr: false })

import type { Invoice } from '@/types'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDate } from '@/lib/utils/date'

interface BillingData {
  invoices: Invoice[]
}

const PERIOD_OPTIONS = [
  { label: 'Este mes', value: 'month' },
  { label: 'Este trimestre', value: 'quarter' },
  { label: 'Este año', value: 'year' },
  { label: 'Todo', value: 'all' },
]

type TabKey = 'paid' | 'pending' | 'cancelled'

// ── Helpers ────────────────────────────────────────────────────────────────
function fmtCurrency(n: number | string) {
  return formatCurrency(n)
}

function fmtDate(iso: string) {
  return formatDate(iso, 'short')
}

function fmtInvoiceCode(num?: number | null) {
  if (!num) return 'BORRADOR'
  return `F-${String(num).padStart(4, '0')}`
}

function filterByPeriod(invoices: Invoice[], period: string): Invoice[] {
  if (period === 'all') return invoices
  const now = new Date()
  let cutoff: Date
  if (period === 'month') cutoff = new Date(now.getFullYear(), now.getMonth(), 1)
  else if (period === 'quarter') cutoff = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1)
  else cutoff = new Date(now.getFullYear(), 0, 1)
  
  const cutoffTime = cutoff.getTime()
  return invoices.filter(inv => new Date(inv.created_at).getTime() >= cutoffTime)
}

// ── Sub-components ─────────────────────────────────────────────────────────
function KpiCard({ label, value, delta, icon: Icon, color }: {
  label: string; value: string; delta?: number | null; icon: typeof Receipt; color: string
}) {
  return (
    <div className="vp-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--vp-muted)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
          {label}
        </span>
        <div style={{ width: 34, height: 34, borderRadius: 10, background: color + '18', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={16} color={color} strokeWidth={2.2} />
        </div>
      </div>
      <div style={{ fontSize: 28, fontWeight: 800, fontFamily: 'var(--vp-font-display)', color: 'var(--vp-ink)', lineHeight: 1 }}>
        {value}
      </div>
      {delta !== null && delta !== undefined && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {delta >= 0
            ? <TrendingUp size={13} color="#1D9E75" />
            : <TrendingDown size={13} color="#C9504B" />}
          <span style={{ fontSize: 12, fontWeight: 600, color: delta >= 0 ? '#1D9E75' : '#C9504B' }}>
            {delta >= 0 ? '+' : ''}{delta}% vs mes anterior
          </span>
        </div>
      )}
    </div>
  )
}

function StatusBadge({ status }: { status: Invoice['status'] }) {
  const map: Record<Invoice['status'], { label: string; cls: string }> = {
    paid:      { label: 'Pagada',    cls: 'vp-badge vp-badge-success' },
    pending:   { label: 'Pendiente', cls: 'vp-badge vp-badge-warning' },
    cancelled: { label: 'Cancelada', cls: 'vp-badge vp-badge-danger' },
  }
  const { label, cls } = map[status]
  return <span className={cls}>{label}</span>
}

function InvoiceRow({ inv, expanded, onToggle }: {
  inv: Invoice; expanded: boolean; onToggle: () => void
}) {
  const appt = inv.appointments as any
  console.log('FacturacionClient InvoiceRow appt:', appt)
  const petData = Array.isArray(appt?.pets) ? appt.pets[0] : appt?.pets
  const profileData = Array.isArray(appt?.profiles) ? appt.profiles[0] : appt?.profiles

  const petName   = petData?.name ?? '—'
  const petBreed  = petData?.breed ?? ''
  const petAvatar = petData?.photo_url
  const ownerName = profileData?.full_name ?? '—'
  const ownerAvatar = profileData?.avatar_url

  return (
    <>
      <tr
        onClick={onToggle}
        style={{ cursor: 'pointer', transition: 'background 0.15s' }}
        className="inv-row"
      >
        <td style={{ padding: '12px 16px', fontWeight: 700, fontSize: 13, color: 'var(--vp-coral)', fontFamily: 'var(--vp-font-display)', whiteSpace: 'nowrap' }}>
          {fmtInvoiceCode(inv.invoice_number)}
        </td>
        <td style={{ padding: '12px 16px', fontSize: 13, color: 'var(--vp-muted)', whiteSpace: 'nowrap' }}>
          {fmtDate(inv.created_at)}
        </td>
        <td style={{ padding: '12px 16px', fontSize: 13 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: petName !== '—' ? 6 : 0 }}>
            <Avatar url={ownerAvatar} name={ownerName} size={28} type="user" />
            <div style={{ fontWeight: 600, color: 'var(--vp-ink)' }}>{ownerName}</div>
          </div>
          {petName !== '—' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingLeft: 8 }}>
              <Avatar url={petAvatar} name={petName} size={20} type="pet" />
              <div style={{ fontSize: 12, color: 'var(--vp-muted)' }}>
                {petName} {petBreed ? <span style={{ opacity: 0.7 }}>({petBreed})</span> : ''}
              </div>
            </div>
          )}
        </td>
        <td style={{ padding: '12px 16px', fontWeight: 700, fontSize: 14, color: 'var(--vp-ink)', whiteSpace: 'nowrap' }}>
          {fmtCurrency(Number(inv.total))}
        </td>
        <td style={{ padding: '12px 16px' }}>
          <StatusBadge status={inv.status} />
        </td>
        <td style={{ padding: '12px 16px', textAlign: 'center' }}>
          {expanded
            ? <ChevronUp size={16} color="var(--vp-muted)" />
            : <ChevronDown size={16} color="var(--vp-muted)" />}
        </td>
      </tr>
      {expanded && (
        <tr>
          <td colSpan={6} style={{ padding: 0, background: 'var(--vp-bg)' }}>
            <div style={{ padding: '16px 24px', borderTop: '1px solid var(--vp-border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--vp-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', margin: 0 }}>
                  Detalle de la factura
                </p>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={() => exportSingleCSV(inv)} className="vp-btn vp-btn-secondary vp-btn-sm" style={{ gap: 6, padding: '4px 10px', fontSize: 11 }}>
                    <Download size={14} /> CSV
                  </button>
                  <button onClick={() => exportInvoicePDF(inv)} className="vp-btn vp-btn-secondary vp-btn-sm" style={{ gap: 6, padding: '4px 10px', fontSize: 11 }}>
                    <Download size={14} /> Descargar PDF
                  </button>
                </div>
              </div>
              {(inv.invoice_items ?? []).length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--vp-muted)', margin: 0 }}>Sin ítems registrados.</p>
              ) : (
                <div style={{ background: 'var(--vp-white)', borderRadius: 'var(--vp-r-sm)', border: '1px solid var(--vp-border-md)', overflow: 'hidden' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ background: 'var(--vp-bg)', borderBottom: '1px solid var(--vp-border)' }}>
                        {['Concepto', 'Cant.', 'P. Unitario', 'Total'].map(h => (
                          <th key={h} style={{ fontSize: 11, fontWeight: 700, color: 'var(--vp-muted)', padding: '8px 12px', textAlign: 'left', textTransform: 'uppercase' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(inv.invoice_items ?? []).map((item, idx, arr) => (
                        <tr key={item.id} style={{ borderBottom: idx === arr.length - 1 ? 'none' : '1px solid var(--vp-border-md)' }}>
                          <td style={{ fontSize: 13, padding: '10px 12px', color: 'var(--vp-ink)' }}>{item.service_name}</td>
                          <td style={{ fontSize: 13, padding: '10px 12px', color: 'var(--vp-muted)' }}>{item.quantity}</td>
                          <td style={{ fontSize: 13, padding: '10px 12px', color: 'var(--vp-muted)' }}>{fmtCurrency(Number(item.unit_price))}</td>
                          <td style={{ fontSize: 13, padding: '10px 12px', fontWeight: 600, color: 'var(--vp-ink)' }}>{fmtCurrency(Number(item.total_price))}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot style={{ borderTop: '2px solid var(--vp-border)' }}>
                      <tr>
                        <td colSpan={3} style={{ textAlign: 'right', padding: '12px 12px 4px', fontSize: 12, color: 'var(--vp-muted)' }}>Subtotal</td>
                        <td style={{ padding: '12px 12px 4px', fontSize: 13, fontWeight: 600, color: 'var(--vp-ink)' }}>{fmtCurrency(Number(inv.subtotal))}</td>
                      </tr>
                      <tr>
                        <td colSpan={3} style={{ textAlign: 'right', padding: '4px 12px', fontSize: 12, color: 'var(--vp-muted)' }}>Impuestos</td>
                        <td style={{ padding: '4px 12px', fontSize: 13, fontWeight: 600, color: 'var(--vp-ink)' }}>{fmtCurrency(Number(inv.tax_amount))}</td>
                      </tr>
                      <tr style={{ background: 'var(--vp-bg)' }}>
                        <td colSpan={3} style={{ textAlign: 'right', padding: '10px 12px', fontSize: 13, fontWeight: 800, color: 'var(--vp-ink)', textTransform: 'uppercase' }}>Total</td>
                        <td style={{ padding: '10px 12px', fontSize: 15, fontWeight: 800, color: 'var(--vp-coral)' }}>{fmtCurrency(Number(inv.total))}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

// Export Utils handled in ExportUtils.ts

// ── Main Component ─────────────────────────────────────────────────────────
export default function FacturacionClient({ data }: { data: BillingData }) {
  const [period, setPeriod] = useState<string>('all')
  const [activeTab, setActiveTab] = useState<TabKey>('paid')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const filtered = useMemo(() => filterByPeriod(data.invoices, period), [data.invoices, period])

  const tabInvoices = useMemo(() =>
    filtered.filter(inv => inv.status === activeTab),
  [filtered, activeTab])

  // ── Agregaciones dinámicas reaccionando al período ──────────────────────────
  const { kpis, lineData, pieData } = useMemo(() => {
    const now = new Date()
    const currentPaid = filtered.filter(i => i.status === 'paid')
    
    // KPIs básicos
    const paidCount = currentPaid.length
    const pendingCount = filtered.filter(i => i.status === 'pending').length
    const ingresosActual = currentPaid.reduce((s, i) => s + Number(i.total), 0)
    
    // Delta (sólo si estamos viendo el mes actual)
    let deltaIngresos: number | null = null
    if (period === 'month') {
      const startPrevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime()
      const endPrevMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999).getTime()
      const prevPaid = data.invoices.filter(i => {
        const t = new Date(i.created_at).getTime()
        return i.status === 'paid' && t >= startPrevMonth && t <= endPrevMonth
      })
      const ingresosAnterior = prevPaid.reduce((s, i) => s + Number(i.total), 0)
      deltaIngresos = ingresosAnterior === 0 ? null : Math.round(((ingresosActual - ingresosAnterior) / ingresosAnterior) * 100)
    }

    // Gráfico de Línea (últimos 6 meses dentro del filtro seleccionado)
    const lineData: { month: string; ingresos: number }[] = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const mStart = new Date(d.getFullYear(), d.getMonth(), 1).getTime()
      const mEnd = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999).getTime()
      
      const rawLabel = formatDate(d, { customOptions: { month: 'short' } }).replace('.', '')
      const label = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1)
      
      const total = currentPaid
        .filter(inv => {
          const t = new Date(inv.created_at).getTime()
          return t >= mStart && t <= mEnd
        })
        .reduce((s, inv) => s + Number(inv.total), 0)
        
      lineData.push({ month: label, ingresos: Math.round(total * 100) / 100 })
    }

    // Gráfico de Dona (top 5 servicios)
    const serviceCountMap: Record<string, number> = {}
    for (const inv of currentPaid) {
      for (const item of (inv.invoice_items ?? [])) {
        const name = item.service_name || 'Otro'
        serviceCountMap[name] = (serviceCountMap[name] || 0) + (item.quantity ?? 1)
      }
    }
    const pieData = Object.entries(serviceCountMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, value]) => ({ name, value }))

    return {
      kpis: { ingresosActual, deltaIngresos, paidCount, pendingCount },
      lineData,
      pieData
    }
  }, [filtered, data.invoices, period])

  const tabs: { key: TabKey; label: string; count: number }[] = [
    { key: 'paid',      label: 'Emitidas',   count: kpis.paidCount },
    { key: 'pending',   label: 'Pendientes', count: kpis.pendingCount },
    { key: 'cancelled', label: 'Canceladas', count: filtered.filter(i => i.status === 'cancelled').length },
  ]

  const toggleRow = (id: string) => setExpandedId(prev => prev === id ? null : id)

  // Botones de acción encapsulados para el PageHeader
  const HeaderActions = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }} className="no-print">
      {/* Selector de período Premium */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        background: 'var(--vp-surface)',
        padding: '3px',
        borderRadius: 999,
        border: '1px solid var(--vp-border-md)',
        boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', padding: '0 8px 0 6px', color: 'var(--vp-muted)', borderRight: '1px solid var(--vp-border)', marginRight: 4 }}>
           <Calendar size={14} strokeWidth={2.5} />
        </div>
        {PERIOD_OPTIONS.map(o => {
          const isActive = period === o.value
          return (
            <button
              key={o.value}
              onClick={() => setPeriod(o.value)}
              style={{
                padding: '6px 14px',
                border: 'none',
                background: isActive ? 'var(--vp-white)' : 'transparent',
                color: isActive ? 'var(--vp-ink)' : 'var(--vp-muted)',
                fontFamily: 'var(--vp-font-body)',
                fontSize: 12.5,
                fontWeight: isActive ? 700 : 500,
                borderRadius: 999,
                cursor: 'pointer',
                transition: 'all 0.25s cubic-bezier(0.2, 0.8, 0.2, 1)',
                boxShadow: isActive ? '0 2px 8px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04), inset 0 0 0 1px var(--vp-border-md)' : 'none',
              }}
              onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.color = 'var(--vp-ink)' }}
              onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.color = 'var(--vp-muted)' }}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, paddingBottom: 40 }}>
      <PageHeader
        title="Facturación"
        icon={<Receipt size={22} />}
        subtitle="Historial de ingresos, facturas y evolución financiera."
        actions={HeaderActions}
      />

      {/* ── KPI Cards ──────────────────────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
        <KpiCard
          label="Ingresos del período"
          value={fmtCurrency(kpis.ingresosActual)}
          delta={kpis.deltaIngresos}
          icon={TrendingUp}
          color="#10b981"
        />
        <KpiCard
          label="Facturas pagadas"
          value={String(kpis.paidCount)}
          icon={FileText}
          color="#3ba99c"
        />
        <KpiCard
          label="Facturas pendientes"
          value={String(kpis.pendingCount)}
          icon={Clock}
          color="#f59e0b"
        />
      </div>

      {/* ── Charts ─────────────────────────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
        <div className="vp-card" style={{ minWidth: 0 }}>
          <p style={{ margin: '0 0 16px', fontSize: 13, fontWeight: 700, color: 'var(--vp-ink)', fontFamily: 'var(--vp-font-display)' }}>
            Evolución de ingresos
          </p>
          <div style={{ width: '100%', height: 200, minWidth: 0 }}>
            <BillingLineChart data={lineData} />
          </div>
        </div>

        <div className="vp-card" style={{ minWidth: 0 }}>
          <p style={{ margin: '0 0 16px', fontSize: 13, fontWeight: 700, color: 'var(--vp-ink)', fontFamily: 'var(--vp-font-display)' }}>
            Servicios más vendidos
          </p>
          <div style={{ width: '100%', height: 200, minWidth: 0 }}>
            <BillingPieChart data={pieData} />
          </div>
        </div>
      </div>

      {/* ── Invoice Table ───────────────────────────────────────────────── */}
      <div className="vp-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ display: 'flex', borderBottom: '1px solid var(--vp-border)', padding: '0 4px' }}>
          {tabs.map(t => (
            <button
              key={t.key}
              onClick={() => { setActiveTab(t.key); setExpandedId(null) }}
              style={{
                padding: '14px 18px', border: 'none', background: 'transparent', cursor: 'pointer',
                fontSize: 13, fontWeight: activeTab === t.key ? 700 : 500,
                fontFamily: 'var(--vp-font-body)',
                color: activeTab === t.key ? 'var(--vp-coral)' : 'var(--vp-muted)',
                borderBottom: activeTab === t.key ? '2px solid var(--vp-coral)' : '2px solid transparent',
                transition: 'all 0.15s',
                display: 'flex', alignItems: 'center', gap: 6,
              }}
            >
              {t.label}
              {t.count > 0 && (
                <span style={{
                  minWidth: 18, height: 18, borderRadius: 9, padding: '0 5px',
                  background: activeTab === t.key ? 'var(--vp-coral-soft)' : 'var(--vp-surface)',
                  color: activeTab === t.key ? 'var(--vp-coral)' : 'var(--vp-muted)',
                  fontSize: 10, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>

        <div style={{ overflowX: 'auto' }}>
          {tabInvoices.length === 0 ? (
            <div style={{ padding: '48px 24px', textAlign: 'center', color: 'var(--vp-muted)', fontSize: 14 }}>
              <Receipt size={32} style={{ marginBottom: 12, opacity: 0.3 }} />
              <p style={{ margin: 0 }}>No hay facturas {tabs.find(t => t.key === activeTab)?.label.toLowerCase()} en este período.</p>
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--vp-bg)' }}>
                  {['Nº Factura', 'Fecha', 'Cliente', 'Importe', 'Estado', ''].map(h => (
                    <th key={h} style={{
                      padding: '10px 16px', fontSize: 11, fontWeight: 700, color: 'var(--vp-muted)',
                      textAlign: 'left', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap',
                    }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tabInvoices.map(inv => (
                  <InvoiceRow
                    key={inv.id}
                    inv={inv}
                    expanded={expandedId === inv.id}
                    onToggle={() => toggleRow(inv.id)}
                  />
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <style>{`
        .inv-row:hover { background: var(--vp-bg); }
        .inv-row td { border-bottom: 1px solid var(--vp-border); }

        @media print {
          .no-print, .vp-sidebar, nav, header, aside { display: none !important; }
          body { background: white !important; }
          .vp-card { border: 1px solid #ddd !important; box-shadow: none !important; }
          @page { margin: 1.5cm; }
        }

        @media (max-width: 640px) {
          table thead th:nth-child(2),
          table tbody td:nth-child(2) { display: none; }
        }
      `}</style>
    </div>
  )
}
