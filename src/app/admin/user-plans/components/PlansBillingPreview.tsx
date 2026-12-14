'use client'

import React from 'react'
import { Check } from 'lucide-react'
import { formatCurrency } from '@/lib/utils/currency'
import type { UserPlanData } from '@/services/plans/plan-permissions.service'

export interface PlansBillingPreviewProps {
  plans: UserPlanData[]
  previewBilling: 'monthly' | 'annual'
  onPreviewBillingChange: (billing: 'monthly' | 'annual') => void
}

export function PlansBillingPreview({
  plans,
  previewBilling,
  onPreviewBillingChange,
}: PlansBillingPreviewProps) {
  return (
    <div className="bg-slate-900 rounded-3xl p-6 sm:p-10 text-white space-y-8 animate-in fade-in">
      <div className="text-center max-w-xl mx-auto space-y-3">
        <span className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider bg-white/10 text-vp-coral rounded-full">
          Simulador en Vivo · App Tutor
        </span>
        <h2 className="text-2xl sm:text-3xl font-black">
          Elige el plan ideal para cuidar la salud de tu mascota
        </h2>
        <p className="text-xs text-slate-400">
          Cobertura sanitaria integral, videollamadas con veterinarios colegiados y descuentos en la tienda.
        </p>

        {/* Toggle Mensual / Anual */}
        <div className="inline-flex bg-slate-800 p-1 rounded-2xl gap-1 mt-4">
          <button
            type="button"
            onClick={() => onPreviewBillingChange('monthly')}
            className={`py-1.5 px-4 rounded-xl text-xs font-bold transition-all cursor-pointer border-none ${
              previewBilling === 'monthly' ? 'bg-vp-coral text-white' : 'text-slate-400 bg-transparent'
            }`}
          >
            Mensual
          </button>
          <button
            type="button"
            onClick={() => onPreviewBillingChange('annual')}
            className={`py-1.5 px-4 rounded-xl text-xs font-bold transition-all cursor-pointer border-none flex items-center gap-1.5 ${
              previewBilling === 'annual' ? 'bg-vp-coral text-white' : 'text-slate-400 bg-transparent'
            }`}
          >
            <span>Anual</span>
            <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/30 text-emerald-300 text-[9px] font-black">
              -20%
            </span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
        {plans.map((p, idx) => {
          const price = previewBilling === 'annual' && p.price_per_seat > 0
            ? p.price_per_seat * 0.8
            : p.price_per_seat
          const isHighlighted = idx === 1

          return (
            <div
              key={p.id}
              className={`rounded-3xl p-6 flex flex-col justify-between space-y-6 ${
                isHighlighted
                  ? 'bg-white text-slate-900 ring-4 ring-vp-coral'
                  : 'bg-slate-800 text-white'
              }`}
            >
              <div className="space-y-2">
                <h4 className="text-base font-extrabold">{p.name}</h4>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-black">
                    {price === 0 ? 'Gratis' : formatCurrency(price)}
                  </span>
                  {price > 0 && <span className="text-xs opacity-60">/ mes</span>}
                </div>
              </div>

              <ul className="space-y-2 text-xs">
                {p.features.map((f, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Check size={14} className="text-emerald-500 shrink-0 mt-0.5" />
                    <span className="opacity-90">{f}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                className={`w-full py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer border-none shadow-md ${
                  isHighlighted
                    ? 'bg-vp-coral text-white hover:bg-vp-coral-dark'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                {price === 0 ? 'Empezar Gratis' : 'Seleccionar Plan'}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
