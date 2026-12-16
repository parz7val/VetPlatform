'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { XCircle, Clock } from 'lucide-react'
import { cancelAppointmentAction, proposeRescheduleAction } from '@/app/actions/appointments'
import { formatDate } from '@/lib/utils/date'
import { PendingAppointmentPanel } from './components/PendingAppointmentPanel'
import { ConfirmedAppointmentPanel } from './components/ConfirmedAppointmentPanel'
import { CompletedAppointmentPanel, type AppointmentInvoice } from './components/CompletedAppointmentPanel'
import { CancelWarningModal, RescheduleModal } from './components/AppointmentActionModals'

function uuidv4() {
  if (typeof window !== 'undefined' && window.crypto && window.crypto.randomUUID) {
    return window.crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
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
  appointmentId: string
  initialStatus: string
  initialNotes: string | null
  initialCancelReason: string | null
  petId: string
  modality?: string
  isVirtual?: boolean
  initialInvoice?: AppointmentInvoice | null
  appointmentDate?: string
}) {
  const router = useRouter()
  const [status, setStatus] = useState<string>(initialStatus)
  const [notes, setNotes] = useState<string>(initialNotes ?? '')
  const [cancelReason, setCancelReason] = useState<string>(initialCancelReason ?? '')
  const [loading, setLoading] = useState<boolean>(false)
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
  const [showWarningModal, setShowWarningModal] = useState<boolean>(false)
  const [showRescheduleModal, setShowRescheduleModal] = useState<boolean>(false)
  const [newDate, setNewDate] = useState<string>('')
  const [newTime, setNewTime] = useState<string>('')
  const [errorMsg, setErrorMsg] = useState<string>('')

  const now = new Date()
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const isFutureAppointment = Boolean(appointmentDate && appointmentDate > todayStr)

  const [invoice, setInvoice] = useState<AppointmentInvoice | null | undefined>(initialInvoice)
  const [paymentMethod, setPaymentMethod] = useState<string>('cash')
  const [registeringPayment, setRegisteringPayment] = useState<boolean>(false)
  const [idempotencyKey] = useState<string>(() => uuidv4())
  const [showReceipt, setShowReceipt] = useState<boolean>(false)

  const isVideo = modality === 'videollamada' || modality === 'virtual' || Boolean(isVirtual)
  const busy = loading || isSubmitting

  useEffect(() => {
    setInvoice(initialInvoice)
  }, [initialInvoice])

  const handleUpdate = async (newStatus: string, extra: Record<string, string | null> = {}) => {
    setIsSubmitting(true)
    setLoading(true)
    setErrorMsg('')
    try {
      if (newStatus === 'cancelled') {
        const res = await cancelAppointmentAction(appointmentId, extra.cancellation_reason ?? undefined)
        if (!res.success) {
          setErrorMsg(res.error ?? 'Error al cancelar la cita')
          return
        }
      } else {
        const res = await fetch(`/api/appointments/${appointmentId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: newStatus, ...extra }),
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

  const futureDateLabel = appointmentDate
    ? formatDate(appointmentDate, { customOptions: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } }) || appointmentDate
    : 'futuro'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {errorMsg && (
        <div
          style={{
            fontSize: 13,
            color: 'var(--vp-danger-fg, #C9504B)',
            background: 'var(--vp-danger, #FCEAEA)',
            border: '1px solid var(--vp-border)',
            borderRadius: 8,
            padding: '10px 14px',
          }}
        >
          {errorMsg}
        </div>
      )}

      {status === 'pending' && (
        <PendingAppointmentPanel
          isVideo={isVideo}
          notes={notes}
          cancelReason={cancelReason}
          disabled={busy}
          onNotesChange={setNotes}
          onCancelReasonChange={setCancelReason}
          onConfirm={() => handleUpdate('confirmed', { notes: notes || null })}
          onCancel={() => handleUpdate('cancelled', { cancellation_reason: cancelReason || 'Cancelada por el veterinario' })}
          onOpenReschedule={() => setShowRescheduleModal(true)}
        />
      )}

      {status === 'reschedule_pending' && (
        <div
          style={{
            background: '#fffbe3',
            border: '1.5px solid #fde047',
            borderRadius: 12,
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            color: '#854d0e',
            fontSize: 13,
          }}
        >
          <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Clock size={16} /> Propuesta de Reprogramación Enviada
          </div>
          <p style={{ margin: 0, lineHeight: 1.4 }}>
            Se ha enviado la propuesta de nuevo horario al tutor. Esperando su aprobación para confirmar la nueva fecha.
          </p>
        </div>
      )}

      {status === 'confirmed' && (
        <ConfirmedAppointmentPanel
          appointmentId={appointmentId}
          isFutureAppointment={isFutureAppointment}
          futureDateLabel={futureDateLabel}
          onOpenReschedule={() => setShowRescheduleModal(true)}
          onOpenCancel={() => setShowWarningModal(true)}
        />
      )}

      {status === 'completed' && (
        <CompletedAppointmentPanel
          petId={petId}
          appointmentId={appointmentId}
          invoice={invoice}
          paymentMethod={paymentMethod}
          registeringPayment={registeringPayment}
          idempotencyKey={idempotencyKey}
          showReceipt={showReceipt}
          onPaymentMethodChange={setPaymentMethod}
          onToggleReceipt={() => setShowReceipt(s => !s)}
          onRegisteringChange={setRegisteringPayment}
          onError={setErrorMsg}
          onInvoicePaid={() => {
            setInvoice(prev => (prev ? { ...prev, status: 'paid' } : prev))
            router.refresh()
          }}
        />
      )}

      {status === 'cancelled' && (
        <div
          style={{
            background: 'var(--vp-danger, #FCEAEA)',
            color: 'var(--vp-danger-fg, #C9504B)',
            padding: '12px 16px',
            borderRadius: 10,
            fontSize: 13,
            fontWeight: 500,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <XCircle size={16} /> Cita Cancelada {cancelReason && ` - Motivo: ${cancelReason}`}
        </div>
      )}

      {status === 'expired' && (
        <div
          style={{
            background: '#f3f4f6',
            color: '#4b5563',
            padding: '12px 16px',
            borderRadius: 10,
            fontSize: 13,
            fontWeight: 500,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            border: '1px solid var(--vp-border)',
          }}
        >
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
        <CancelWarningModal
          disabled={busy}
          isSubmitting={isSubmitting}
          onCancel={() => setShowWarningModal(false)}
          onConfirm={async () => {
            await handleUpdate('cancelled', { cancellation_reason: cancelReason || 'Cancelada por el veterinario' })
            setShowWarningModal(false)
          }}
        />
      )}

      {showRescheduleModal && (
        <RescheduleModal
          newDate={newDate}
          newTime={newTime}
          disabled={busy}
          isSubmitting={isSubmitting}
          onDateChange={setNewDate}
          onTimeChange={setNewTime}
          onClose={() => setShowRescheduleModal(false)}
          onConfirm={handleReschedule}
        />
      )}
    </div>
  )
}
