'use client'

import React, { useState } from 'react'
import { PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js'
import { Loader2, ShieldCheck } from 'lucide-react'

export interface StripeGenericPaymentFormProps {
  returnUrl: string
  buttonText?: string
  isProcessing?: boolean
  onSuccess: (paymentIntentId?: string) => void
  onError?: (error: string) => void
}

export function StripeGenericPaymentForm({
  returnUrl,
  buttonText = 'Pagar ahora',
  isProcessing = false,
  onSuccess,
  onError,
}: StripeGenericPaymentFormProps) {
  const stripe = useStripe()
  const elements = useElements()
  const [internalLoading, setInternalLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const loading = isProcessing || internalLoading

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!stripe || !elements || loading) return

    setInternalLoading(true)
    setErrorMessage(null)

    try {
      const { error: submitErr } = await elements.submit()
      if (submitErr) {
        const msg = submitErr.message ?? 'Error al preparar el pago'
        setErrorMessage(msg)
        onError?.(msg)
        setInternalLoading(false)
        return
      }

      const confirmResult = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: returnUrl },
        redirect: 'if_required',
      })

      if (confirmResult.error) {
        const msg = confirmResult.error.message ?? 'El pago no pudo procesarse'
        setErrorMessage(msg)
        onError?.(msg)
        setInternalLoading(false)
        return
      }

      const paymentIntentId = confirmResult.paymentIntent?.id
      onSuccess(paymentIntentId)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error inesperado al procesar el pago'
      setErrorMessage(msg)
      onError?.(msg)
    } finally {
      setInternalLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement
        options={{
          layout: 'tabs',
          wallets: { applePay: 'auto', googlePay: 'auto' },
        }}
      />

      {errorMessage && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 font-medium animate-in fade-in">
          {errorMessage}
        </div>
      )}

      <button
        type="submit"
        disabled={!stripe || !elements || loading}
        className="w-full rounded-xl bg-[var(--vp-coral)] hover:opacity-95 disabled:opacity-50 text-white font-bold py-3 text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer border-none"
      >
        {loading ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            <span>Procesando pago seguro...</span>
          </>
        ) : (
          <span>{buttonText}</span>
        )}
      </button>

      <div className="flex items-center justify-center gap-1.5 text-slate-400 text-xs text-center">
        <ShieldCheck size={14} className="text-emerald-500 shrink-0" />
        <span>Pago encriptado SSL de 256 bits procesado por <strong>Stripe</strong></span>
      </div>
    </form>
  )
}
