'use client'

import React from 'react'
import { ArrowLeft } from 'lucide-react'
import { formatCurrency } from '@/lib/utils/currency'
import { StripeElementsContainer } from '@/components/shared/payments/StripeElementsContainer'
import { StripeGenericPaymentForm } from '@/components/shared/payments/StripeGenericPaymentForm'

export interface StorePaymentStepProps {
  clientSecret: string
  total: number
  returnUrl: string
  onPaymentSuccess: (paymentIntentId?: string) => void
  onBack: () => void
  isProcessing?: boolean
  errorMessage?: string | null
}

export function StorePaymentStep({
  clientSecret,
  total,
  returnUrl,
  onPaymentSuccess,
  onBack,
  isProcessing = false,
  errorMessage = null,
}: StorePaymentStepProps) {
  return (
    <div className="space-y-4 text-xs animate-in fade-in">
      {/* Cabecera del paso de pago */}
      <div className="flex items-center justify-between bg-slate-50 p-3 rounded-2xl border border-slate-100">
        <button
          type="button"
          onClick={onBack}
          disabled={isProcessing}
          className="flex items-center gap-1 text-slate-500 hover:text-slate-800 font-semibold cursor-pointer border-none bg-transparent p-0 disabled:opacity-50"
        >
          <ArrowLeft size={13} />
          <span>Modificar entrega</span>
        </button>
        <div className="text-right">
          <span className="text-[11px] text-slate-400 block">Total a cobrar:</span>
          <span className="font-extrabold text-slate-900 text-sm">{formatCurrency(total)}</span>
        </div>
      </div>

      {errorMessage && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 font-medium animate-in fade-in">
          {errorMessage}
        </div>
      )}

      {/* Contenedor de Stripe Elements */}
      <div className="pt-1">
        <StripeElementsContainer clientSecret={clientSecret}>
          <StripeGenericPaymentForm
            returnUrl={returnUrl}
            buttonText={`Pagar ${formatCurrency(total)}`}
            isProcessing={isProcessing}
            onSuccess={onPaymentSuccess}
          />
        </StripeElementsContainer>
      </div>
    </div>
  )
}
