'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle, XCircle, Loader2, DollarSign, Video, Calendar, Clock } from 'lucide-react'
import { cancelAppointmentAction, proposeRescheduleAction } from '@/app/actions/appointments'
import { processPayment } from '@/app/actions/billing'
import PremiumReceipt from '@/components/shared/PremiumReceipt'

function uuidv4() {
  if (typeof window !== 'undefined' && window.crypto && window.crypto.randomUUID) {
    return window.crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

export default function AppointmentDetailActions({
  appointmentId,
  initialStatus,
  initialNotes,
  initialCancelReason,
  petId,
  modality,
  isVirtual,
  initialInvoice,
  appointmentDate,
}: {
  appointmentId:       string
  initialStatus:       string
  initialNotes:        string | null
  initialCancelReason: string | null
  petId:               string
  modality?:           string
  isVirtual?:          boolean
  initialInvoice?:     any
  appointmentDate?:    string
}) {
  const router = useRouter()
  const [status, setStatus]           = useState<string>(initialStatus)
  const [notes, setNotes]             = useState<string>(initialNotes ?? '')
  const [cancelReason, setCancelReason] = useState<string>(initialCancelReason ?? '')
  const [loading, setLoading]         = useState<boolean>(false)
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
  const [showWarningModal, setShowWarningModal] = useState<boolean>(false)
  const [showRescheduleModal, setShowRescheduleModal] = useState<boolean>(false)
  const [newDate, setNewDate]                 = useState<string>('')
  const [newTime, setNewTime]                 = useState<string>('')
  const [errorMsg, setErrorMsg]       = useState<string>('')

  // Check if appointment is scheduled for a future date
  const now = new Date()
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const isFutureAppointment = Boolean(appointmentDate && appointmentDate > todayStr)

  // Estados del flujo de facturación y pago inline
  const [invoice, setInvoice] = useState<any>(initialInvoice)
  const [paymentMethod, setPaymentMethod] = useState<string>('cash')
  const [registeringPayment, setRegisteringPayment] = useState<boolean>(false)
  const [idempotencyKey] = useState<string>(() => uuidv4())
  const [showReceipt, setShowReceipt] = useState<boolean>(false)

  const isVideo = modality === 'videollamada' || modality === 'virtual' || Boolean(isVirtual)

  // Sincronizar factura si el prop inicial cambia
  useEffect(() => {
    setInvoice(initialInvoice)
  }, [initialInvoice])

  // ── Actualización de estado estándar (confirm / cancel) ──────────────────
  const handleUpdate = async (newStatus: string, extra: Record<string, any> = {}) => {
    setIsSubmitting(true)
    setLoading(true)
    setErrorMsg('')
    try {
      const isCancel = newStatus === 'cancelled'
      if (isCancel) {
        const res = await cancelAppointmentAction(appointmentId, extra.cancellation_reason)
        if (!res.success) {
          setErrorMsg(res.error ?? 'Error al cancelar la cita')
          return
        }
      } else {
        const url = `/api/appointments/${appointmentId}`
        const res = await fetch(url, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify({ status: newStatus, ...extra }),
        })
        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          setErrorMsg(data.error ?? 'Error al confirmar la cita')
          return
        }
      }
      setStatus(newStatus)
      router.refresh()
    } catch {
      setErrorMsg('Error de red. Intenta de nuevo.')
    } finally {
      setLoading(false)
      setIsSubmitting(false)
    }
  }

  const handleReschedule = async () => {
    if (!newDate || !newTime) {
      setErrorMsg('Selecciona una fecha y hora válidas.')
      return
    }
    setIsSubmitting(true)
    setLoading(true)
    setErrorMsg('')
    try {
      const res = await proposeRescheduleAction(appointmentId, newDate, newTime, notes || undefined)
      if (!res.success) {
        setErrorMsg(res.error ?? 'Error al solicitar la reprogramación')
        return
      }
      setStatus('reschedule_pending')
      setShowRescheduleModal(false)
      router.refresh()
    } catch {
      setErrorMsg('Error de red. Intenta de nuevo.')
    } finally {
      setLoading(false)
      setIsSubmitting(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* ── Error message ──────────────────────────────────────────────────── */}
      {errorMsg && (
        <div style={{
          fontSize: 13,
          color: 'var(--vp-danger-fg, #C9504B)',
          background: 'var(--vp-danger, #FCEAEA)',
          border: '1px solid var(--vp-border)',
          borderRadius: 8,
          padding: '10px 14px',
        }}>
          {errorMsg}
        </div>
      )}

      {/* ── ESTADO: PENDIENTE ──────────────────────────────────────────────── */}
      {status === 'pending' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {isVideo && (
            <div style={{
              background: 'linear-gradient(135deg, rgba(99,102,241,.08), rgba(129,140,248,.08))',
              border: '1px solid rgba(99,102,241,.2)',
              borderRadius: 10,
              padding: '12px 14px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              fontSize: 13,
              color: '#4f46e5',
              fontWeight: 500,
            }}>
              <Video size={15} strokeWidth={2} style={{ flexShrink: 0 }} />
              Esta es una consulta virtual. Al confirmar, el tutor recibirá el enlace de videollamada.
            </div>
          )}

          <div>
            <label style={{ font: 'var(--vp-text-sm)', fontWeight: 600, color: 'var(--vp-ink)', display: 'block', marginBottom: 6 }}>
              Nota para el tutor (opcional):
            </label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Ej. Favor de traer carnet de vacunación..."
              className="vp-input"
              rows={2}
              style={{ fontSize: 13, width: '100%', resize: 'vertical' }}
              disabled={loading || isSubmitting}
            />
          </div>

          <div>
            <label style={{ font: 'var(--vp-text-sm)', fontWeight: 600, color: 'var(--vp-ink)', display: 'block', marginBottom: 6 }}>
              Motivo de rechazo (opcional si cancela):
            </label>
            <input
              type="text"
              value={cancelReason}
              onChange={e => setCancelReason(e.target.value)}
              placeholder="Ej. Horario no disponible..."
              className="vp-input"
              style={{ fontSize: 13 }}
              disabled={loading || isSubmitting}
            />
          </div>

          <div style={{ display: 'flex', gap: 12, marginTop: 4 }}>
            <button
              onClick={() => handleUpdate('confirmed', { notes: notes || null })}
              disabled={loading || isSubmitting}
              className="vp-btn vp-btn-primary"
              style={{ flex: 1, justifyContent: 'center', background: 'var(--vp-success-fg, #1D9E75)' }}
            >
              {(loading || isSubmitting) ? (
                <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Cargando...</>
              ) : (
                <><CheckCircle size={16} /> Confirmar cita</>
              )}
            </button>
            <button
              onClick={() => handleUpdate('cancelled', { cancellation_reason: cancelReason || 'Cancelada por el veterinario' })}
              disabled={loading || isSubmitting}
              className="vp-btn vp-btn-secondary"
              style={{ flex: 1, justifyContent: 'center' }}
            >
              {(loading || isSubmitting) ? (
                <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Cargando...</>
              ) : (
                <><XCircle size={16} style={{ color: 'var(--vp-danger-fg)' }} /> Rechazar</>
              )}
            </button>
          </div>

          <button
            onClick={() => setShowRescheduleModal(true)}
            disabled={loading || isSubmitting}
            className="vp-btn vp-btn-secondary"
            style={{ width: '100%', justifyContent: 'center', display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <Calendar size={16} /> Solicitar Reprogramación
          </button>
        </div>
      )}

      {/* ── ESTADO: RESCHEDULE_PENDING ──────────────────────────────────────── */}
      {status === 'reschedule_pending' && (
        <div style={{
          background: '#fffbe3',
          border: '1.5px solid #fde047',
          borderRadius: 12,
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          color: '#854d0e',
          fontSize: 13
        }}>
          <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Clock size={16} /> Propuesta de Reprogramación Enviada
          </div>
          <p style={{ margin: 0, lineHeight: 1.4 }}>
            Se ha enviado la propuesta de nuevo horario al tutor. Esperando su aprobación para confirmar la nueva fecha.
          </p>
        </div>
      )}

      {/* ── ESTADO: CONFIRMADA ────────────────────────────────────────────── */}
      {/* ── ESTADO: CONFIRMADA ────────────────────────────────────────────── */}
      {status === 'confirmed' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {isFutureAppointment ? (
            <div style={{
              background: '#f0f9ff',
              border: '1.5px solid #bae6fd',
              borderRadius: 12,
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              color: '#0369a1'
            }}>
              <div style={{ fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Calendar size={18} style={{ color: '#0284c7' }} />
                Cita Programada para el Futuro
              </div>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: '#0c4a6e' }}>
                Esta consulta está agendada para el <strong>{appointmentDate ? new Date(appointmentDate + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'futuro'}</strong>. El botón para iniciar la videollamada / consulta estará disponible el día de la cita.
              </p>
              <button
                disabled
                style={{
                  width: '100%',
                  justifyContent: 'center',
                  background: '#cbd5e1',
                  color: '#64748b',
                  padding: '14px',
                  borderRadius: 12,
                  fontSize: 15,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  border: 'none',
                  cursor: 'not-allowed',
                  marginTop: 4
                }}
              >
                Consulta disponible el día de la cita
              </button>
            </div>
          ) : (
            <button
              onClick={() => window.open(`/vet/consultation/${appointmentId}`, '_blank')}
              className="vp-btn vp-btn-primary"
              style={{ 
                width: '100%', 
                justifyContent: 'center', 
                background: '#4f46e5', 
                padding: '14px', 
                borderRadius: 12, 
                fontSize: 15,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                border: 'none',
                cursor: 'pointer'
              }}
            >
              Iniciar consulta
            </button>
          )}

          <div style={{ display: 'flex', gap: 16 }}>
            <button
              onClick={() => setShowRescheduleModal(true)}
              style={{ 
                flex: 1, 
                justifyContent: 'center', 
                color: 'var(--vp-coral)', 
                border: '1.5px solid var(--vp-coral-soft)',
                background: 'var(--vp-white)',
                padding: '12px',
                borderRadius: 10,
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              Reprogramar cita
            </button>
            <button
              onClick={() => setShowWarningModal(true)}
              style={{ 
                flex: 1, 
                justifyContent: 'center', 
                color: 'var(--vp-coral)', 
                border: '1.5px solid var(--vp-coral-soft)',
                background: 'var(--vp-white)',
                padding: '12px',
                borderRadius: 10,
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              Cancelar cita
            </button>
          </div>
        </div>
      )}

      {/* ── ESTADO: COMPLETADA ────────────────────────────────────────────── */}
      {status === 'completed' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{
            background: 'var(--vp-success, #E8F8F3)',
            color: 'var(--vp-success-fg, #1D9E75)',
            padding: '12px 16px',
            borderRadius: 10,
            fontSize: 13, fontWeight: 500,
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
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

          {/* Integración de Cobro y Factura Inline */}
          {invoice && (
            <div style={{
              background: '#f8fafc',
              border: '1.5px solid #e2e8f0',
              borderRadius: 14,
              padding: 16,
              marginTop: 8,
              display: 'flex',
              flexDirection: 'column',
              gap: 12
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: '#475569' }}>Estado de Facturación:</span>
                <span style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '3px 8px',
                  borderRadius: 9999,
                  background: invoice.status === 'paid' ? '#dcfce7' : '#fee2e2',
                  color: invoice.status === 'paid' ? '#15803d' : '#991b1b',
                  textTransform: 'uppercase'
                }}>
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
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="vp-input"
                      style={{ fontSize: 13, flex: 1, padding: '8px 12px' }}
                      disabled={registeringPayment}
                    >
                      <option value="cash">Efectivo</option>
                      <option value="credit_card">Tarjeta</option>
                      <option value="transfer">Transferencia</option>
                    </select>
                    <button
                      onClick={async () => {
                        setRegisteringPayment(true)
                        setErrorMsg('')
                        try {
                          const res = await processPayment({
                            invoiceId: invoice.id,
                            amount: Number(invoice.total),
                            paymentMethod,
                            idempotencyKey,
                          })
                          if (!res.success) {
                            setErrorMsg(res.error ?? 'Error al registrar el pago')
                          } else {
                            setInvoice((prev: any) => ({ ...prev, status: 'paid' }))
                            router.refresh()
                          }
                        } catch {
                          setErrorMsg('Error de red al procesar el pago')
                        } finally {
                          setRegisteringPayment(false)
                        }
                      }}
                      disabled={registeringPayment}
                      className="vp-btn vp-btn-primary"
                      style={{ background: '#059669', border: 'none', display: 'flex', alignItems: 'center', gap: 6 }}
                    >
                      {registeringPayment ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <DollarSign size={14} />}
                      Registrar Pago
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 12 }}>
                  <button
                    onClick={() => setShowReceipt(!showReceipt)}
                    className="vp-btn vp-btn-secondary"
                    style={{ width: '100%', justifyContent: 'center', display: 'flex', alignItems: 'center', gap: 6 }}
                  >
                    <CheckCircle size={14} /> {showReceipt ? 'Ocultar Recibo de Pago' : 'Ver Recibo de Pago'}
                  </button>
                  {showReceipt && (
                    <div style={{ marginTop: 12 }}>
                      <PremiumReceipt invoice={invoice} onClose={() => setShowReceipt(false)} />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── ESTADO: CANCELADA ─────────────────────────────────────────────── */}
      {status === 'cancelled' && (
        <div style={{
          background: 'var(--vp-danger, #FCEAEA)',
          color: 'var(--vp-danger-fg, #C9504B)',
          padding: '12px 16px',
          borderRadius: 10,
          fontSize: 13, fontWeight: 500,
          display: 'flex', alignItems: 'center', gap: 8,
        }}>
          <XCircle size={16} /> Cita Cancelada {cancelReason && ` - Motivo: ${cancelReason}`}
        </div>
      )}

      {status === 'expired' && (
        <div style={{
          background: '#f3f4f6',
          color: '#4b5563',
          padding: '12px 16px',
          borderRadius: 10,
          fontSize: 13, fontWeight: 500,
          display: 'flex', flexDirection: 'column', gap: 6,
          border: '1px solid var(--vp-border)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            <XCircle size={16} style={{ color: '#6b7280' }} /> Consulta Expirada (No Asistida)
          </div>
          <p style={{ margin: 0, opacity: 0.9, fontSize: 12 }}>
            Esta cita expiró sin registrar asistencia. No es posible iniciar videollamadas ni realizar acciones adicionales.
          </p>
        </div>
      )}

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes pulse-dot {
          0%, 100% { opacity: 1; transform: scale(1); }
          50%       { opacity: .6; transform: scale(.85); }
        }
        .info-tooltip-container:hover .info-tooltip-card {
          opacity: 1 !important;
          transform: translateY(0) !important;
          pointer-events: auto !important;
        }
      `}</style>

      {showWarningModal && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 10000,
          background: 'rgba(0,0,0,.6)', display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          backdropFilter: 'blur(4px)', padding: 20
        }}>
          <div style={{
            background: '#fff', borderRadius: 16, padding: '24px 22px',
            maxWidth: 420, width: '100%', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.15)',
            textAlign: 'left'
          }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 18, fontWeight: 700, color: '#dc2626', display: 'flex', alignItems: 'center', gap: 6 }}>
              ⚠️ ¡Atención Crítica!
            </h3>
            <p style={{ margin: '0 0 20px', fontSize: 13.5, color: '#374151', lineHeight: 1.5 }}>
              Cancelar una cita previamente confirmada afectará negativamente tu valoración y visibilidad en el directorio público. ¿Estás seguro de que deseas proceder con la cancelación?
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="vp-btn vp-btn-secondary"
                onClick={() => setShowWarningModal(false)}
                disabled={loading || isSubmitting}
                style={{ flex: 1, justifyContent: 'center' }}
              >
                Volver
              </button>
              <button
                type="button"
                className="vp-btn"
                onClick={async () => {
                  await handleUpdate('cancelled', { cancellation_reason: cancelReason || 'Cancelada por el veterinario' })
                  setShowWarningModal(false)
                }}
                disabled={loading || isSubmitting}
                style={{ flex: 1.5, justifyContent: 'center', background: '#dc2626', color: '#fff', border: 'none', borderRadius: 12, fontWeight: 700, cursor: (loading || isSubmitting) ? 'not-allowed' : 'pointer' }}
              >
                {isSubmitting ? (
                  <><Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> Cancelando...</>
                ) : (
                  'Confirmar Cancelación'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {showRescheduleModal && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 10000,
          background: 'rgba(0,0,0,.6)', display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          backdropFilter: 'blur(4px)', padding: 20
        }}>
          <div style={{
            background: '#fff', borderRadius: 16, padding: '24px 22px',
            maxWidth: 420, width: '100%', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.15)',
            textAlign: 'left'
          }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 18, fontWeight: 700, color: 'var(--vp-ink)' }}>
              Reprogramar Cita
            </h3>
            <p style={{ margin: '0 0 20px', fontSize: 13.5, color: '#374151', lineHeight: 1.5 }}>
              Selecciona una nueva fecha y hora. Esta acción requerirá confirmación nuevamente y notificará al tutor.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
              <div>
                <label style={{ font: 'var(--vp-text-sm)', fontWeight: 600, color: 'var(--vp-ink)', display: 'block', marginBottom: 6 }}>Nueva Fecha:</label>
                <input 
                  type="date" 
                  value={newDate} 
                  onChange={e => setNewDate(e.target.value)} 
                  className="vp-input"
                  style={{ width: '100%' }}
                  disabled={loading || isSubmitting}
                />
              </div>
              <div>
                <label style={{ font: 'var(--vp-text-sm)', fontWeight: 600, color: 'var(--vp-ink)', display: 'block', marginBottom: 6 }}>Nueva Hora:</label>
                <input 
                  type="time" 
                  value={newTime} 
                  onChange={e => setNewTime(e.target.value)} 
                  className="vp-input"
                  style={{ width: '100%' }}
                  disabled={loading || isSubmitting}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="vp-btn vp-btn-secondary"
                onClick={() => setShowRescheduleModal(false)}
                disabled={loading || isSubmitting}
                style={{ flex: 1, justifyContent: 'center' }}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="vp-btn"
                onClick={handleReschedule}
                disabled={loading || isSubmitting}
                style={{ flex: 1.5, justifyContent: 'center', background: 'var(--vp-brand)', color: '#fff', border: 'none', borderRadius: 12, fontWeight: 700, cursor: (loading || isSubmitting) ? 'not-allowed' : 'pointer' }}
              >
                {isSubmitting ? (
                  <><Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> Enviando...</>
                ) : (
                  'Confirmar Cambio'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
