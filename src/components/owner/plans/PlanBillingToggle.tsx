'use client'

import React from 'react'

interface PlanBillingToggleProps {
  billingPeriod: 'monthly' | 'annual'
  onChange: (period: 'monthly' | 'annual') => void
}

export function PlanBillingToggle({ billingPeriod, onChange }: PlanBillingToggleProps) {
  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 py-2">
      <div>
        <h3 className="text-lg sm:text-xl font-black text-slate-900 m-0">
          Selecciona tu Cobertura
        </h3>
        <p className="text-xs sm:text-sm text-slate-500 m-0 mt-0.5">
          Planes flexibles sin permanencia. Cambia o cancela cuando quieras.
        </p>
      </div>

      <div className="inline-flex bg-slate-100 p-1.5 rounded-2xl border border-slate-200">
        <button
          type="button"
          onClick={() => onChange('monthly')}
          className={`py-2 px-5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer border-none ${
            billingPeriod === 'monthly'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 bg-transparent hover:text-slate-900'
          }`}
        >
          Facturación Mensual
        </button>

        <button
          type="button"
          onClick={() => onChange('annual')}
          className={`py-2 px-5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer border-none flex items-center gap-1.5 ${
            billingPeriod === 'annual'
              ? 'bg-[var(--vp-coral)] text-white shadow-xs'
              : 'text-slate-600 bg-transparent hover:text-slate-900'
          }`}
        >
          <span>Facturación Anual</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
              billingPeriod === 'annual'
                ? 'bg-white/20 text-white'
                : 'bg-emerald-100 text-emerald-700'
            }`}
          >
            -20% dto.
          </span>
        </button>
      </div>
    </div>
  )
}
