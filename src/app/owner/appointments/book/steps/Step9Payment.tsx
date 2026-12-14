'use client'

import React, { useState } from 'react'
import { Check, Lock, Sparkles, RotateCcw } from 'lucide-react'
import type { MedicalService } from '../booking-logic'
import type { VetProfile } from '../hooks/useVetData'
import type { PetOption } from '@/types/appointment-flow'
import { getCancellationLimitHours } from '@/lib/appointments/owner-calendar'
import { useOwnerProfile } from '@/components/owner/providers/OwnerDataContext'
import { PaymentOrderSummary } from './payment/PaymentOrderSummary'
import { StripeElementsWrapper } from './payment/StripeElementsWrapper'
import { TesterSimulationCard } from './payment/TesterSimulationCard'

export interface Step9PaymentProps {
  appointmentId?: string | null
  selectedPet: PetOption | null
  tutorProfile?: {
    full_name?: string | null
    avatar_url?: string | null
    is_tester?: boolean
  } | null
  vetProfile: VetProfile | null
  selectedDate: string | null
  selectedTime: string | null
  selectedServices: MedicalService[]
  paymentConfirmed?: boolean
  isProcessingPayment?: boolean
  totalPrice: number
  onConfirmPayment?: (method: 'stripe' | 'bizum' | 'bypass') => void
  onPaymentSuccess?: () => void
  onCancelReservation?: () => void
}

export function Step9Payment({
  appointmentId,
  selectedPet,
  tutorProfile,
  vetProfile,
  selectedDate,
  selectedTime,
  selectedServices,
  paymentConfirmed = false,
  isProcessingPayment = false,
  totalPrice,
  onConfirmPayment,
  onPaymentSuccess,
  onCancelReservation,
}: Step9PaymentProps) {
  const contextProfile = useOwnerProfile()
  const resolvedTutor = tutorProfile ?? contextProfile
  const isTester = Boolean(resolvedTutor?.is_tester ?? contextProfile?.is_tester)

  const cancellationLimit = getCancellationLimitHours(selectedServices)
  const cancellationText = cancellationLimit === 'never'
    ? 'No permite cancelación (No reembolsable)'
    : `Cancelación gratuita hasta ${cancellationLimit}h antes`

  const [paymentDone, setPaymentDone] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)

  const handleSuccess = () => {
    setPaymentDone(true)
    if (onConfirmPayment) {
      onConfirmPayment('stripe')
    }
    if (onPaymentSuccess) {
      onPaymentSuccess()
    } else if (appointmentId && typeof window !== 'undefined') {
      try {
        sessionStorage.removeItem('bookingWizardState')
      } catch {}
      window.location.href = `/owner/appointments?new=${appointmentId}`
    }
  }

  return (
    <div className="space-y-6 animate-in fade-in max-w-lg mx-auto">
      {/* ── Encabezado ── */}
      <div className="text-center sm:text-left">
        <h2 className="text-base font-extrabold text-slate-900 tracking-tight">
          Finalizar y Pagar Consulta
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Revisa el resumen de tu cita y completa el pago de forma segura.
        </p>
      </div>

      {/* ── Banner Informativo: Modo Tester ── */}
      {isTester && (
        <div className="bg-purple-50/90 border border-purple-200 rounded-2xl p-3.5 flex items-start gap-3 shadow-xs">
          <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Sparkles size={16} />
          </div>
          <div>
            <p className="text-xs font-bold text-purple-900 flex items-center gap-1.5">
              <span>🧪 Modo Tester Habilitado</span>
              <span className="text-[10px] bg-purple-200/70 text-purple-800 px-1.5 py-0.2 rounded font-mono">DEV</span>
            </p>
            <p className="text-[11px] text-purple-700 mt-0.5 leading-relaxed">
              Tienes acceso al <strong>Simulador Rápido (1 Clic)</strong>. Las citas se confirman sin realizar cobros bancarios reales.
            </p>
          </div>
        </div>
      )}

      {/* ── Resumen de la Cita (Modularizado) ── */}
      <PaymentOrderSummary
        selectedPet={selectedPet}
        tutorProfile={resolvedTutor}
        vetProfile={vetProfile}
        selectedDate={selectedDate}
        selectedTime={selectedTime}
        selectedServices={selectedServices}
        totalPrice={totalPrice}
        cancellationText={cancellationText}
      />

      {/* ── Bloque de Pago ── */}
      {paymentConfirmed || paymentDone ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <Check size={18} strokeWidth={3} />
          </div>
          <div>
            <p className="font-bold text-emerald-800 text-sm">Pago Confirmado</p>
            <p className="text-emerald-700 text-xs mt-0.5">Tu cita ha sido reservada y el pago procesado correctamente.</p>
          </div>
        </div>
      ) : isProcessingPayment ? (
        <div className="flex items-center justify-center gap-2 py-6 text-slate-500 text-sm">
          <svg className="animate-spin h-5 w-5 text-[var(--vp-coral)]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
          </svg>
          <span>Procesando pago seguro...</span>
        </div>
      ) : appointmentId ? (
        isTester ? (
          <TesterSimulationCard
            appointmentId={appointmentId}
            amount={totalPrice}
            currency="eur"
            onSuccess={handleSuccess}
          />
        ) : (
          <StripeElementsWrapper
            appointmentId={appointmentId}
            isTesterAccount={false}
            onPaymentSuccess={handleSuccess}
          />
        )
      ) : (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">
          Completa los pasos anteriores para activar el pago.
        </div>
      )}

      {/* Botón de Cancelar Reserva / Modificar */}
      {!paymentConfirmed && !paymentDone && appointmentId && onCancelReservation && (
        <div className="pt-2 border-t border-slate-100 flex flex-col items-center gap-2">
          <p className="text-[11px] text-slate-500 text-center">
            ¿Necesitas cambiar la fecha o no deseas continuar? Puedes cancelar la reserva para liberar el turno.
          </p>
          <button
            type="button"
            disabled={isCancelling}
            onClick={async () => {
              setIsCancelling(true)
              try {
                await onCancelReservation()
              } finally {
                setIsCancelling(false)
              }
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-all cursor-pointer"
          >
            <RotateCcw size={13} className={isCancelling ? 'animate-spin' : ''} />
            <span>{isCancelling ? 'Cancelando reserva...' : 'Cancelar reserva y modificar datos'}</span>
          </button>
        </div>
      )}

      {/* Trust Badge */}
      {!paymentConfirmed && !paymentDone && (
        <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400 text-center">
          <Lock size={12} className="text-slate-400" />
          <span>Pasarela cifrada con SSL de 256 bits · Compatible con PSD2 y 3D Secure</span>
        </div>
      )}
    </div>
  )
}
