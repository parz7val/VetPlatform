'use client'

import React from 'react'
import { X, ShieldCheck, AlertTriangle, Loader2, CreditCard } from 'lucide-react'
import { formatCurrency } from '@/lib/utils/currency'
import type { UserPlanData } from '@/services/plans/plan-permissions.service'
import { PlanPaymentCheckout } from './PlanPaymentCheckout'

interface PlanConfirmationModalProps {
  plan: UserPlanData | null
  billingPeriod: 'monthly' | 'annual'
  activePetsCount: number
  loading: boolean
  isTesterUser: boolean
  onClose: () => void
  onConfirmFree: () => void
  onConfirmPaid: (paymentIntentId?: string, isTesterBypass?: boolean) => void
}

export function PlanConfirmationModal({
  plan,
  billingPeriod,
  activePetsCount,
  loading,
  isTesterUser,
  onClose,
  onConfirmFree,
  onConfirmPaid,
}: PlanConfirmationModalProps) {
  if (!plan) return null

  const isFreePlan = plan.price_per_seat === 0
  const effectivePrice =
    billingPeriod === 'annual' && plan.price_per_seat > 0
      ? plan.price_per_seat * 0.8
      : plan.price_per_seat
  const isDowngradeRisk =
    plan.permissions.max_pets < 999 && activePetsCount > plan.permissions.max_pets

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-100 space-y-6 relative my-auto max-h-[92vh] overflow-y-auto">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition-colors cursor-pointer border-none z-10"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[var(--vp-coral)]/10 text-[var(--vp-coral)] flex items-center justify-center shrink-0">
            {isFreePlan ? <ShieldCheck className="w-6 h-6" /> : <CreditCard className="w-6 h-6" />}
          </div>
          <div>
            <h3 className="text-lg font-black text-slate-900 m-0">
              {isFreePlan ? 'Cambiar a Plan Gratuito' : 'Contratar Plan de Salud'}
            </h3>
            <p className="text-xs text-slate-500 m-0">
              {isFreePlan ? 'Suscripción básica de VetPlatform' : 'Pasarela de pago segura'}
            </p>
          </div>
        </div>

        {/* Plan Summary Card */}
        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">{plan.name}</span>
            <span className="text-sm font-black text-slate-900">
              {isFreePlan ? 'Gratuito' : formatCurrency(effectivePrice) + '/mes'}
            </span>
          </div>

          <div className="text-[11px] text-slate-500 space-y-1">
            <div className="flex justify-between">
              <span>Modalidad:</span>
              <span className="font-semibold text-slate-700 capitalize">
                {billingPeriod === 'annual' ? 'Facturación Anual (-20%)' : 'Facturación Mensual'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Mascotas permitidas:</span>
              <span className="font-semibold text-slate-700">
                {plan.permissions.max_pets >= 999
                  ? 'Ilimitadas'
                  : `Hasta ${plan.permissions.max_pets}`}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Videoconsultas incluidas:</span>
              <span className="font-semibold text-slate-700">
                {plan.permissions.telemedicine_calls >= 999
                  ? 'Ilimitadas'
                  : `${plan.permissions.telemedicine_calls} al mes`}
              </span>
            </div>
          </div>
        </div>

        {/* Downgrade Warning if applicable */}
        {isDowngradeRisk && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-800 m-0 leading-relaxed font-medium">
              Tienes {activePetsCount} mascotas registradas y este plan admite hasta{' '}
              {plan.permissions.max_pets}. Las mascotas excedentes mantendrán su historial pero no
              tendrán cobertura de videoconsultas activas.
            </p>
          </div>
        )}

        {/* Flujo condicional: Si es Gratuito -> Botón directo; Si es de Pago -> Checkout Stripe */}
        {isFreePlan ? (
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="flex-1 py-3 px-4 rounded-2xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all cursor-pointer border-none"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={onConfirmFree}
              disabled={loading}
              className="flex-1 py-3 px-4 rounded-2xl text-xs sm:text-sm font-extrabold bg-[var(--vp-coral)] hover:brightness-110 text-white transition-all cursor-pointer border-none flex items-center justify-center gap-2 shadow-md shadow-red-500/20 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Activando...</span>
                </>
              ) : (
                <span>Confirmar Plan Gratuito</span>
              )}
            </button>
          </div>
        ) : (
          <PlanPaymentCheckout
            plan={plan}
            billingPeriod={billingPeriod}
            isTesterUser={isTesterUser}
            onSuccess={onConfirmPaid}
            onCancel={onClose}
          />
        )}
      </div>
    </div>
  )
}
