'use client'

import { useState } from 'react'
import { PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js'

interface StripePaymentFormProps {
  appointmentId: string
  onSuccess: () => void
}

export function StripePaymentForm({ appointmentId, onSuccess }: StripePaymentFormProps) {
  const stripe = useStripe()
  const elements = useElements()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!stripe || !elements) return

    setLoading(true)
    setError(null)

    const { error: submitErr } = await elements.submit()
    if (submitErr) {
      setError(submitErr.message ?? 'Error al preparar el pago')
      setLoading(false)
      return
    }

    const returnUrl = `${window.location.origin}/owner/appointments?new=${appointmentId}`

    const { error: confirmErr } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: returnUrl },
      redirect: 'if_required',
    })

    if (confirmErr) {
      setError(confirmErr.message ?? 'El pago no pudo procesarse')
      setLoading(false)
      return
    }

    onSuccess()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <PaymentElement
        options={{
          layout: 'tabs',
          wallets: { applePay: 'auto', googlePay: 'auto' },
        }}
      />

      {error && (
        <p className="text-sm text-red-600 font-medium">{error}</p>
      )}

      <button
        type="submit"
        disabled={!stripe || !elements || loading}
        className="w-full rounded-xl bg-[var(--vp-coral)] hover:opacity-90 disabled:opacity-50 text-white font-semibold py-3 text-sm transition-opacity"
      >
        {loading ? 'Procesando pago...' : 'Pagar ahora'}
      </button>

      <p className="text-center text-xs text-gray-400">
        Pago procesado de forma segura por{' '}
        <span className="font-medium text-gray-500">Stripe</span>.
      </p>
    </form>
  )
}
