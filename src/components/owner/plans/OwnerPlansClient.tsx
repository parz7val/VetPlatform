'use client'

import React, { useState, useEffect } from 'react'
import { CheckCircle2, AlertCircle } from 'lucide-react'
import type { OwnerPlanOverview } from '@/services/owner/plans.service'
import type { UserPlanData } from '@/services/plans/plan-permissions.service'
import { CurrentPlanHeader } from './CurrentPlanHeader'
import { PlanBillingToggle } from './PlanBillingToggle'
import { PlanCard } from './PlanCard'
import { PlansComparisonTable } from './PlansComparisonTable'
import { PlanConfirmationModal } from './PlanConfirmationModal'
import { PlansFAQ } from './PlansFAQ'

interface OwnerPlansClientProps {
  initialOverview: OwnerPlanOverview
  isTester: boolean
}

export default function OwnerPlansClient({
  initialOverview,
  isTester,
}: OwnerPlansClientProps) {
  const [overview, setOverview] = useState<OwnerPlanOverview>(initialOverview)
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'annual'>('monthly')
  const [selectedPlanForModal, setSelectedPlanForModal] = useState<UserPlanData | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [notification, setNotification] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)

  // Auto-dismiss notification after 5 seconds
  useEffect(() => {
    if (!notification) return
    const timer = setTimeout(() => setNotification(null), 5000)
    return () => clearTimeout(timer)
  }, [notification])

  // Detección de retorno de pasarela bancaria 3D Secure
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const piId = params.get('payment_intent')
    if (piId) {
      const controller = new AbortController()
      fetch('/api/owner/plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'confirm', paymentIntentId: piId }),
        signal: controller.signal,
      })
        .then(res => res.json())
        .then(data => {
          if (data.success && data.updatedPlan) {
            setOverview(prev => ({
              ...prev,
              currentPlan: {
                id: data.updatedPlan.id,
                name: data.updatedPlan.name,
                price: data.updatedPlan.price_per_seat,
                permissions: data.updatedPlan.permissions,
                isDefault: false,
              },
            }))
          }
        })
        .catch(err => {
          if (err.name !== 'AbortError') {
            console.error('[OwnerPlansClient] Error syncing 3DS return payment:', err)
          }
        })

      setNotification({
        type: 'success',
        message: '¡Pago completado con éxito! Tu nuevo plan de salud se ha activado.',
      })
      // Limpiar URL sin recargar
      window.history.replaceState({}, '', window.location.pathname)

      return () => controller.abort()
    }
  }, [])

  // Confirmación de Plan Gratuito (Starter / 0€)
  const handleConfirmFreePlan = async () => {
    if (!selectedPlanForModal) return
    setSubmitting(true)
    const controller = new AbortController()

    try {
      const res = await fetch('/api/owner/plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'confirm',
          planId: selectedPlanForModal.id,
          billingPeriod,
        }),
        signal: controller.signal,
      })

      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Error al actualizar al plan gratuito')
      }

      setOverview(prev => ({
        ...prev,
        currentPlan: {
          id: selectedPlanForModal.id,
          name: selectedPlanForModal.name,
          price: selectedPlanForModal.price_per_seat,
          permissions: selectedPlanForModal.permissions,
          isDefault: true,
        },
      }))

      setNotification({
        type: 'success',
        message: `¡Plan ${selectedPlanForModal.name} activado con éxito!`,
      })
      setSelectedPlanForModal(null)
    } catch (err: unknown) {
      if (err instanceof Error && err.name !== 'AbortError') {
        console.error('[OwnerPlansClient] Error confirming free plan:', err.message)
        setNotification({
          type: 'error',
          message: err.message || 'Error al procesar el plan gratuito.',
        })
      }
    } finally {
      setSubmitting(false)
    }
  }

  // Confirmación de Plan de Pago (Stripe o Tester Bypass)
  const handleConfirmPaidPlan = async (
    paymentIntentId?: string,
    isTesterBypass?: boolean
  ) => {
    if (!selectedPlanForModal) return
    setSubmitting(true)
    const controller = new AbortController()

    try {
      const res = await fetch('/api/owner/plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'confirm',
          planId: selectedPlanForModal.id,
          billingPeriod,
          paymentIntentId,
          isTesterBypass,
        }),
        signal: controller.signal,
      })

      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Error al confirmar la suscripción')
      }

      setOverview(prev => ({
        ...prev,
        currentPlan: {
          id: selectedPlanForModal.id,
          name: selectedPlanForModal.name,
          price: selectedPlanForModal.price_per_seat,
          permissions: selectedPlanForModal.permissions,
          isDefault: false,
        },
      }))

      const successMsg = isTesterBypass
        ? `⚡ [Tester Bypass] ¡Plan ${selectedPlanForModal.name} activado en modo prueba!`
        : `¡Plan ${selectedPlanForModal.name} activado con éxito! Ya tienes acceso a todos tus beneficios.`

      setNotification({
        type: 'success',
        message: successMsg,
      })
      setSelectedPlanForModal(null)
    } catch (err: unknown) {
      if (err instanceof Error && err.name !== 'AbortError') {
        console.error('[OwnerPlansClient] Error confirming paid plan:', err.message)
        setNotification({
          type: 'error',
          message: err.message || 'Error al procesar la suscripción.',
        })
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8 animate-in fade-in">
      {/* Toast Notification */}
      {notification && (
        <div
          role="alert"
          className={`p-4 rounded-2xl border flex items-center gap-3 transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
          )}
          <span className="text-xs sm:text-sm font-bold flex-1">{notification.message}</span>
        </div>
      )}

      {/* Header with Current Plan */}
      <CurrentPlanHeader
        planName={overview.currentPlan.name}
        price={overview.currentPlan.price}
        permissions={overview.currentPlan.permissions}
        activePetsCount={overview.activePetsCount}
        isDefault={overview.currentPlan.isDefault}
      />

      {/* Billing Selector */}
      <PlanBillingToggle billingPeriod={billingPeriod} onChange={setBillingPeriod} />

      {/* Plans Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
        {overview.availablePlans.map(plan => {
          const isCurrent = overview.currentPlan.id === plan.id
          return (
            <PlanCard
              key={plan.id}
              plan={plan}
              isCurrentPlan={isCurrent}
              billingPeriod={billingPeriod}
              isHighlighted={plan.name.toLowerCase().includes('pro')}
              onSelectPlan={setSelectedPlanForModal}
            />
          )
        })}
      </div>

      {/* Detailed Feature Comparison Table */}
      <PlansComparisonTable plans={overview.availablePlans} />

      {/* FAQ Accordions */}
      <PlansFAQ />

      {/* Confirmation & Payment Modal */}
      <PlanConfirmationModal
        plan={selectedPlanForModal}
        billingPeriod={billingPeriod}
        activePetsCount={overview.activePetsCount}
        loading={submitting}
        isTesterUser={isTester}
        onClose={() => setSelectedPlanForModal(null)}
        onConfirmFree={handleConfirmFreePlan}
        onConfirmPaid={handleConfirmPaidPlan}
      />
    </div>
  )
}
