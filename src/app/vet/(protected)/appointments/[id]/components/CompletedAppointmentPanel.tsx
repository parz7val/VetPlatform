'use client'

import { CheckCircle, Loader2, DollarSign } from 'lucide-react'
import { processPayment } from '@/app/actions/billing'
import PremiumReceipt from '@/components/shared/PremiumReceipt'
import { VpSelect } from '@/components/shared/VpSelect'

export interface AppointmentInvoice {
  id: string
  status: string
  total: number | string
  currency: string
  [key: string]: unknown
}

interface CompletedAppointmentPanelProps {
  petId: string
  appointmentId: string
  invoice: AppointmentInvoice | null | undefined
  paymentMethod: string
  registeringPayment: boolean
  idempotencyKey: string
  showReceipt: boolean
  onPaymentMethodChange: (val: string) => void
  onToggleReceipt: () => void
  onRegisteringChange: (val: boolean) => void
  onError: (msg: string) => void
  onInvoicePaid: () => void
}

export function CompletedAppointmentPanel({
  petId,
  appointmentId,
  invoice,
  paymentMethod,
  registeringPayment,
  idempotencyKey,
  showReceipt,
  onPaymentMethodChange,
  onToggleReceipt,
  onRegisteringChange,
  onError,
  onInvoicePaid,
}: CompletedAppointmentPanelProps) {
  const handleRegisterPayment = async () => {
    if (!invoice) return
    onRegisteringChange(true)
    onError('')
    try {
      const res = await processPayment({
        invoiceId: invoice.id,
        amount: Number(invoice.total),
        paymentMethod,
        idempotencyKey,
      })
      if (!res.success) {
        onError(res.error ?? 'Error al registrar el pago')
      } else {
        onInvoicePaid()
      }
    } catch {
      onError('Error de red al procesar el pago')
    } finally {
      onRegisteringChange(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div
        style={{
          background: 'var(--vp-success, #E8F8F3)',
          color: 'var(--vp-success-fg, #1D9E75)',
          padding: '12px 16px',
          borderRadius: 10,
          fontSize: 13,
          fontWeight: 500,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <CheckCircle size={16} /> Esta consulta ha sido completada con éxito.
      </div>
      <div style={{ display: 'flex', gap: 10 }}>
        <a
          href={`/vet/records/new?pet=${petId}&appointment=${appointmentId}`}
          className="vp-btn vp-btn-primary"
          style={{ flex: 1, justifyContent: 'center' }}
        >
          Crear Registro clínico
        </a>
      </div>

      {invoice && (
        <div
          style={{
            background: '#f8fafc',
            border: '1.5px solid #e2e8f0',
            borderRadius: 14,
            padding: 16,
            marginTop: 8,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: '#475569' }}>Estado de Facturación:</span>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: '3px 8px',
                borderRadius: 9999,
                background: invoice.status === 'paid' ? '#dcfce7' : '#fee2e2',
                color: invoice.status === 'paid' ? '#15803d' : '#991b1b',
                textTransform: 'uppercase',
              }}
            >
              {invoice.status === 'paid' ? 'Pagada' : 'Pendiente de Cobro'}
            </span>
          </div>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#1e293b' }}>
            Total a pagar: {invoice.total} {invoice.currency}
          </div>

          {invoice.status !== 'paid' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, borderTop: '1px solid #e2e8f0', paddingTop: 12 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#475569' }}>Registrar Pago del Cliente:</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <div style={{ flex: 1 }}>
                  <VpSelect
                    value={paymentMethod}
                    onChange={onPaymentMethodChange}
                    disabled={registeringPayment}
                    options={[
                      { value: 'cash', label: 'Efectivo' },
                      { value: 'credit_card', label: 'Tarjeta' },
                      { value: 'transfer', label: 'Transferencia' },
                    ]}
                  />
                </div>
                <button
                  onClick={handleRegisterPayment}
                  disabled={registeringPayment}
                  className="vp-btn vp-btn-primary"
                  style={{ background: '#059669', border: 'none', display: 'flex', alignItems: 'center', gap: 6 }}
                >
                  {registeringPayment ? (
                    <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
                  ) : (
                    <DollarSign size={14} />
                  )}
                  Registrar Pago
                </button>
              </div>
            </div>
          ) : (
            <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 12 }}>
              <button
                onClick={onToggleReceipt}
                className="vp-btn vp-btn-secondary"
                style={{ width: '100%', justifyContent: 'center', display: 'flex', alignItems: 'center', gap: 6 }}
              >
                <CheckCircle size={14} /> {showReceipt ? 'Ocultar Recibo de Pago' : 'Ver Recibo de Pago'}
              </button>
              {showReceipt && (
                <div style={{ marginTop: 12 }}>
                  <PremiumReceipt invoice={invoice as unknown as Parameters<typeof PremiumReceipt>[0]['invoice']} onClose={onToggleReceipt} />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
