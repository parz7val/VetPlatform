'use client'

import React from 'react'
import { Check, Star, Video, ShoppingBag, HeartPulse, ArrowRight } from 'lucide-react'
import { formatCurrency } from '@/lib/utils/currency'
import type { UserPlanData } from '@/services/plans/plan-permissions.service'

interface PlanCardProps {
  plan: UserPlanData
  isCurrentPlan: boolean
  billingPeriod: 'monthly' | 'annual'
  isHighlighted?: boolean
  onSelectPlan: (plan: UserPlanData) => void
}

export function PlanCard({
  plan,
  isCurrentPlan,
  billingPeriod,
  isHighlighted = false,
  onSelectPlan,
}: PlanCardProps) {
  const basePrice = plan.price_per_seat
  const effectivePrice = billingPeriod === 'annual' && basePrice > 0 ? basePrice * 0.8 : basePrice
  const perMonthLabel = basePrice > 0 ? '/ mes' : ''
  const isPro = plan.name.toLowerCase().includes('pro') || isHighlighted

  return (
    <div
      className={`relative rounded-3xl p-6 sm:p-7 flex flex-col justify-between transition-all duration-300 ${
        isPro
          ? 'bg-white border-2 border-[var(--vp-coral)] shadow-xl shadow-red-500/10 ring-4 ring-[var(--vp-coral)]/10 scale-[1.02]'
          : 'bg-white border border-slate-200 shadow-sm hover:shadow-md'
      }`}
    >
      {/* Popular Badge */}
      {isPro && (
        <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[var(--vp-coral)] text-white text-[11px] font-extrabold uppercase tracking-wider px-3.5 py-1 rounded-full shadow-sm flex items-center gap-1">
          <Star className="w-3 h-3 fill-current" />
          <span>Más Recomendado</span>
        </div>
      )}

      {/* Plan Header */}
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h4 className="text-lg sm:text-xl font-black text-slate-900 m-0">
              {plan.name}
            </h4>
            <p className="text-xs text-slate-500 font-medium m-0 mt-1">
              {plan.permissions.max_pets >= 999
                ? 'Mascotas ilimitadas'
                : `Hasta ${plan.permissions.max_pets} ${
                    plan.permissions.max_pets === 1 ? 'mascota' : 'mascotas'
                  }`}
            </p>
          </div>

          {isCurrentPlan && (
            <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
              Plan Actual
            </span>
          )}
        </div>

        {/* Pricing */}
        <div className="py-2 border-y border-slate-100">
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
              {basePrice === 0 ? 'Gratis' : formatCurrency(effectivePrice)}
            </span>
            {perMonthLabel && (
              <span className="text-xs font-semibold text-slate-500">{perMonthLabel}</span>
            )}
          </div>

          {billingPeriod === 'annual' && basePrice > 0 && (
            <p className="text-[11px] text-emerald-600 font-bold m-0 mt-1">
              Cobrado anualmente ({formatCurrency(effectivePrice * 12)}/año)
            </p>
          )}
        </div>

        {/* Key Limits summary */}
        <div className="space-y-2 py-1">
          <div className="flex items-center gap-2 text-xs text-slate-700 font-medium">
            <Video className="w-4 h-4 text-blue-500 shrink-0" />
            <span>
              {plan.permissions.telemedicine_calls >= 999
                ? 'Videoconsultas ilimitadas'
                : plan.permissions.telemedicine_calls > 0
                ? `${plan.permissions.telemedicine_calls} videoconsultas al mes`
                : 'Sin videoconsultas'}
            </span>
          </div>

          {plan.permissions.store_discount_pct > 0 && (
            <div className="flex items-center gap-2 text-xs text-slate-700 font-medium">
              <ShoppingBag className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>{plan.permissions.store_discount_pct}% descuento en toda la tienda</span>
            </div>
          )}

          {plan.permissions.emergency_24_7 && (
            <div className="flex items-center gap-2 text-xs text-slate-700 font-medium">
              <HeartPulse className="w-4 h-4 text-red-500 shrink-0" />
              <span>Atención prioritaria de urgencias 24/7</span>
            </div>
          )}
        </div>

        {/* Features list */}
        <div className="pt-2 space-y-2.5">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
            Incluye:
          </span>
          <ul className="space-y-2 m-0 p-0 list-none">
            {plan.features.map((feature, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-600">
                <div className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-3 h-3 stroke-[3]" />
                </div>
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* CTA Button */}
      <div className="pt-6 mt-4 border-t border-slate-100">
        {isCurrentPlan ? (
          <button
            type="button"
            disabled
            className="w-full py-3 px-4 rounded-2xl text-xs font-extrabold bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed text-center"
          >
            Tu Plan Actual
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onSelectPlan(plan)}
            className={`w-full py-3 px-4 rounded-2xl text-xs sm:text-sm font-extrabold transition-all duration-200 cursor-pointer border-none flex items-center justify-center gap-2 shadow-md active:scale-98 ${
              isPro
                ? 'bg-[var(--vp-coral)] hover:brightness-110 text-white shadow-red-500/20'
                : 'bg-slate-900 hover:bg-slate-800 text-white'
            }`}
          >
            <span>{basePrice === 0 ? 'Volver a Starter' : 'Contratar Plan'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  )
}
