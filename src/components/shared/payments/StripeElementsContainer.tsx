'use client'

import React, { useMemo } from 'react'
import { loadStripe, type Stripe as StripeType } from '@stripe/stripe-js'
import { Elements } from '@stripe/react-stripe-js'
import { AlertCircle } from 'lucide-react'

const STRIPE_PK = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ''

let stripePromise: Promise<StripeType | null> | null = null
function getStripeInstance() {
  if (!stripePromise && STRIPE_PK) {
    stripePromise = loadStripe(STRIPE_PK)
  }
  return stripePromise
}

export interface StripeElementsContainerProps {
  clientSecret: string
  children: React.ReactNode
}

export function StripeElementsContainer({
  clientSecret,
  children,
}: StripeElementsContainerProps) {
  const stripe = useMemo(() => getStripeInstance(), [])

  if (!STRIPE_PK) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 leading-relaxed flex items-start gap-2.5">
        <AlertCircle size={16} className="text-amber-600 shrink-0 mt-0.5" />
        <div>
          <strong className="block font-bold">Pasarela no configurada:</strong>
          <span>Falta definir <code>NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY</code> en las variables de entorno.</span>
        </div>
      </div>
    )
  }

  if (!clientSecret) {
    return null
  }

  return (
    <Elements
      stripe={stripe}
      options={{
        clientSecret,
        appearance: {
          theme: 'stripe',
          variables: {
            colorPrimary: '#E8603A',
            colorText: '#0f172a',
            colorDanger: '#ef4444',
            borderRadius: '12px',
            fontFamily: 'inherit',
            spacingUnit: '4px',
          },
          rules: {
            '.Input': {
              border: '1px solid #e2e8f0',
              boxShadow: 'none',
              padding: '12px',
            },
            '.Input:focus': {
              border: '1px solid #E8603A',
              boxShadow: '0 0 0 1px #E8603A',
            },
          },
        },
      }}
    >
      {children}
    </Elements>
  )
}
