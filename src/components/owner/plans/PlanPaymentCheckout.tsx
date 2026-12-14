'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { Zap, AlertCircle, Loader2, RefreshCw } from 'lucide-react'
import { formatCurrency } from '@/lib/utils/currency'
import { StripeElementsContainer } from '@/components/shared/payments/StripeElementsContainer'
import { StripeGenericPaymentForm } from '@/components/shared/payments/StripeGenericPaymentForm'
import type { UserPlanData } from '@/services/plans/plan-permissions.service'

export interface PlanPaymentCheckoutProps {
  plan: UserPlanData
  billingPeriod: 'monthly' | 'annual'
  isTesterUser: boolean
  onSuccess: (paymentIntentId?: string, isTesterBypass?: boolean) => void
  onCancel: () => void
}

interface IntentData {
  clientSecret: string
  paymentIntentId: string
  total: number
  isTester: boolean
}

export function PlanPaymentCheckout({
  plan,
  billingPeriod,
  isTesterUser,
  onSuccess,
  onCancel,
}: PlanPaymentCheckoutProps) {
  const [loadingIntent, setLoadingIntent] = useState(true)
  const [intentError, setIntentError] = useState<string | null>(null)
  const [intentData, setIntentData] = useState<IntentData | null>(null)
  const [isProcessingBypass, setIsProcessingBypass] = useState(false)

  const fetchPaymentIntent = useCallback(async (signal?: AbortSignal) => {
    setLoadingIntent(true)
    setIntentError(null)

    try {
      const res = await fetch('/api/owner/plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'intent',
          planId: plan.id,
          billingPeriod,
        }),
        signal,
      })

      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'No se pudo inicializar la pasarela de pago')
      }

      setIntentData({
        clientSecret: data.clientSecret,
        paymentIntentId: data.paymentIntentId,
        total: data.total,
        isTester: data.isTester ?? isTesterUser,
      })
    } catch (err: unknown) {
      if (signal?.aborted) return
      const msg = err instanceof Error ? err.message : 'Error al conectar con la pasarela bancaria'
      console.error('[PlanPaymentCheckout] Error loading intent:', msg)
      setIntentError(msg)
    } finally {
      if (!signal?.aborted) {
        setLoadingIntent(false)
      }
    }
  }, [plan.id, billingPeriod, isTesterUser])

  useEffect(() => {
    const controller = new AbortController()
    fetchPaymentIntent(controller.signal)
    return () => controller.abort()
  }, [fetchPaymentIntent])

  const handleTesterBypass = async () => {
    setIsProcessingBypass(true)
    try {
      await onSuccess(undefined, true)
    } finally {
      setIsProcessingBypass(false)
    }
  }

  if (loadingIntent) {
    return (
      <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
        <Loader2 className="w-8 h-8 text-[var(--vp-coral)] animate-spin" />
        <p className="text-xs font-semibold text-slate-600 m-0">
          Preparando pasarela de pago segura con Stripe...
        </p>
        <span className="text-[11px] text-slate-400">Verificando tarifas y modalidades disponibles</span>
      </div>
    )
  }

  if (intentError || !intentData) {
    return (
      <div className="py-6 space-y-4 text-center">
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-start gap-3 text-left">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div className="text-xs text-red-800 space-y-1">
            <span className="font-bold block">Error al cargar la pasarela</span>
            <p className="m-0 leading-relaxed">{intentError || 'No se recibieron datos de pago válidos.'}</p>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all cursor-pointer border-none"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => fetchPaymentIntent()}
            className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold bg-[var(--vp-coral)] hover:brightness-110 text-white transition-all cursor-pointer border-none flex items-center justify-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reintentar</span>
          </button>
        </div>
      </div>
    )
  }

  const isTesterActive = intentData.isTester || isTesterUser

  return (
    <div className="space-y-4 animate-in fade-in">
      {/* Resumen del Cobro */}
      <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-100 flex items-center justify-between text-xs">
        <div>
          <span className="text-slate-500 block text-[11px]">Total a pagar ahora:</span>
          <span className="font-black text-slate-900 text-base">
            {formatCurrency(intentData.total)}
          </span>
        </div>
        <div className="text-right">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            Modalidad
          </span>
          <span className="font-semibold text-slate-700 capitalize text-xs">
            {billingPeriod === 'annual' ? 'Anual (-20%)' : 'Mensual'}
          </span>
        </div>
      </div>

      {/* Banner y Bypass de Tester si el usuario tiene privilegios */}
      {isTesterActive && (
        <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <div className="w-6 h-6 rounded-lg bg-amber-200/70 text-amber-900 flex items-center justify-center shrink-0 mt-0.5">
              <Zap className="w-3.5 h-3.5" />
            </div>
            <div className="text-xs text-amber-950 space-y-0.5">
              <span className="font-bold block">Modo Tester Activo</span>
              <p className="text-[11px] text-amber-800 m-0 leading-relaxed">
                Tu perfil dispone de privilegios de prueba. Puedes completar el pago con tarjeta de prueba en Stripe o activar el plan directamente sin cargo.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleTesterBypass}
            disabled={isProcessingBypass}
            className="w-full py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs transition-all cursor-pointer border-none flex items-center justify-center gap-1.5 shadow-xs disabled:opacity-50"
          >
            {isProcessingBypass ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Activando plan...</span>
              </>
            ) : (
              <>
                <Zap className="w-3.5 h-3.5 fill-current" />
                <span>⚡ Activar con Tester Bypass (Sin Tarjeta)</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Separador si hay bypass de tester */}
      {isTesterActive && (
        <div className="relative flex py-1 items-center">
          <div className="grow border-t border-slate-200" />
          <span className="shrink mx-3 text-[10px] uppercase font-bold text-slate-400">
            o paga con tarjeta bancaria
          </span>
          <div className="grow border-t border-slate-200" />
        </div>
      )}

      {/* Pasarela Stripe Elements */}
      <StripeElementsContainer clientSecret={intentData.clientSecret}>
        <StripeGenericPaymentForm
          returnUrl={`${typeof window !== 'undefined' ? window.location.origin : ''}/owner/plans?payment_intent=${intentData.paymentIntentId}`}
          buttonText={`Pagar ${formatCurrency(intentData.total)} y Activar`}
          onSuccess={(piId) => onSuccess(piId || intentData.paymentIntentId, false)}
        />
      </StripeElementsContainer>
    </div>
  )
}
