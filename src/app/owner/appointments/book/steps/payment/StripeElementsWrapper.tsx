'use client'

import { useEffect, useState } from 'react'
import { loadStripe, type Stripe as StripeType } from '@stripe/stripe-js'
import { Elements } from '@stripe/react-stripe-js'
import { getBookingPaymentIntentAction } from '@/app/actions/billing'
import { TesterSimulationCard } from './TesterSimulationCard'
import { StripePaymentForm } from './StripePaymentForm'

const STRIPE_PK = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ''

let stripePromise: Promise<StripeType | null> | null = null
function getStripe() {
  if (!stripePromise) stripePromise = loadStripe(STRIPE_PK)
  return stripePromise
}

interface StripeElementsWrapperProps {
  appointmentId: string
  isTesterAccount: boolean
  onPaymentSuccess: () => void
}

export function StripeElementsWrapper({
  appointmentId,
  isTesterAccount,
  onPaymentSuccess,
}: StripeElementsWrapperProps) {
  const [clientSecret, setClientSecret] = useState<string | null>(null)
  const [amount, setAmount] = useState(0)
  const [currency, setCurrency] = useState('eur')
  const [isTesterFlow, setIsTesterFlow] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()

    async function init() {
      setLoading(true)
      setLoadError(null)
      try {
        const result = await getBookingPaymentIntentAction(appointmentId)
        if (cancelled) return

        if (!result.success) {
          setLoadError(result.error ?? 'No se pudo inicializar el pago')
          return
        }

        setAmount(result.amount ?? 0)
        setCurrency(result.currency ?? 'eur')

        if (result.isTester || isTesterAccount) {
          setIsTesterFlow(true)
        } else if (result.clientSecret) {
          setClientSecret(result.clientSecret)
        } else {
          setLoadError('Error al obtener la sesión de pago')
        }
      } catch {
        if (!cancelled) setLoadError('Error de red al conectar con el servidor de pagos')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void init()
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [appointmentId, isTesterAccount])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10 text-gray-400 text-sm">
        Preparando sesión de pago segura…
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {loadError}
      </div>
    )
  }

  if (isTesterFlow) {
    return (
      <TesterSimulationCard
        appointmentId={appointmentId}
        amount={amount}
        currency={currency}
        onSuccess={onPaymentSuccess}
      />
    )
  }

  if (!STRIPE_PK) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 leading-relaxed">
        <strong>Configuración de pasarela pendiente:</strong> Falta configurar la clave pública de Stripe en el entorno (<code>NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY</code>).
      </div>
    )
  }

  if (!clientSecret) return null

  return (
    <Elements
      stripe={getStripe()}
      options={{
        clientSecret,
        appearance: {
          theme: 'stripe',
          variables: {
            colorPrimary: '#E8603A',
            borderRadius: '8px',
            fontFamily: 'inherit',
          },
        },
      }}
    >
      <StripePaymentForm appointmentId={appointmentId} onSuccess={onPaymentSuccess} />
    </Elements>
  )
}
