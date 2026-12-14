'use client'

import { useState } from 'react'
import { processCheckout } from '@/app/actions/billing'
import { toDeterministicUuid } from '@/lib/stripe'

interface TesterSimulationCardProps {
  appointmentId: string
  amount: number
  currency: string
  onSuccess: () => void
}

export function TesterSimulationCard({
  appointmentId,
  amount,
  currency,
  onSuccess,
}: TesterSimulationCardProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fmt = (n: number) =>
    new Intl.NumberFormat('es-ES', { style: 'currency', currency: currency.toUpperCase() }).format(n)

  async function handleSimulate() {
    setLoading(true)
    setError(null)
    try {
      const idempotencyKey = toDeterministicUuid(`tester-sim-${appointmentId}`)
      const result = await processCheckout({
        appointmentId,
        amount,
        paymentMethod: 'bypass',
        idempotencyKey,
      })
      if (result.success) {
        onSuccess()
      } else {
        setError(result.error ?? 'Error en la simulación de pago')
      }
    } catch {
      setError('Error inesperado. Inténtalo de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="rounded-xl border-2 border-dashed border-yellow-400 bg-yellow-50 p-5 space-y-3">
      <div className="flex items-center gap-2">
        <span className="text-yellow-600 text-lg">🧪</span>
        <p className="font-semibold text-yellow-800 text-sm">Modo Tester — Simulador de Pago</p>
      </div>
      <p className="text-yellow-700 text-xs leading-relaxed">
        Esta cuenta está marcada como entorno de prueba. El pago se registrará como completado sin
        procesar ninguna transacción real en Stripe.
      </p>

      {error && (
        <p className="text-red-600 text-xs font-medium">{error}</p>
      )}

      <button
        type="button"
        onClick={handleSimulate}
        disabled={loading}
        className="w-full rounded-lg bg-yellow-500 hover:bg-yellow-600 disabled:opacity-60 text-white font-semibold py-2.5 text-sm transition-colors"
      >
        {loading ? 'Simulando pago...' : `Simular pago de ${fmt(amount)}`}
      </button>
    </div>
  )
}
