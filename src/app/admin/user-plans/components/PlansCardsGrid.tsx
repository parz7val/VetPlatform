'use client'

import React from 'react'
import {
  PawPrint,
  Video,
  Percent,
  Sparkles,
  LifeBuoy,
  Check,
  Edit3,
  Trash2,
} from 'lucide-react'
import { formatCurrency } from '@/lib/utils/currency'
import type { UserPlanData } from '@/services/plans/plan-permissions.service'
import { DEFAULT_BASIC_PERMISSIONS } from '@/services/plans/plan-permissions.service'

export interface PlansCardsGridProps {
  plans: UserPlanData[]
  onEditPlan: (plan: UserPlanData) => void
  onDeletePlan: (id: string, name: string) => void
}

export function PlansCardsGrid({
  plans,
  onEditPlan,
  onDeletePlan,
}: PlansCardsGridProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in">
      {plans.map((plan) => {
        const perms = plan.permissions || DEFAULT_BASIC_PERMISSIONS
        const isStarter = plan.price_per_seat === 0
        const isPremium = plan.price_per_seat >= 15
        const isPro = !isStarter && !isPremium

        return (
          <div
            key={plan.id}
            className={`rounded-3xl p-6 sm:p-7 flex flex-col justify-between space-y-6 transition-all duration-300 relative ${
              isPremium
                ? 'bg-slate-900 text-white shadow-xl border border-slate-800'
                : isPro
                ? 'bg-white text-slate-800 border-2 border-vp-coral shadow-md ring-4 ring-vp-coral/10'
                : 'bg-white text-slate-800 border border-slate-200/80 shadow-xs'
            }`}
          >
            {/* Badge Superior */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span
                className={`px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider rounded-lg ${
                  isPremium
                    ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-900'
                    : isPro
                    ? 'bg-rose-50 text-vp-coral'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {isPremium ? 'Máxima Cobertura 24/7' : isPro ? 'Más Recomendado' : 'Nivel Inicial'}
              </span>

              <div className="flex items-center gap-1.5">
                {plan.platform === 'mobile_apk' ? (
                  <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-black uppercase tracking-wider">
                    📱 APK Móvil
                  </span>
                ) : plan.platform === 'universal' ? (
                  <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-black uppercase tracking-wider">
                    ⚡ Universal
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black uppercase tracking-wider">
                    🌐 Web (Stripe)
                  </span>
                )}
                <div className="flex items-center gap-1">
                  <span className={`w-2 h-2 rounded-full ${plan.is_active ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                  <span className="text-[10px] font-semibold text-slate-400">
                    {plan.is_active ? 'Activo' : 'Pausado'}
                  </span>
                </div>
              </div>
            </div>

            {/* Título y Tarifa */}
            <div className="space-y-1">
              <h3 className={`text-lg font-black tracking-tight ${isPremium ? 'text-white' : 'text-slate-900'}`}>
                {plan.name}
              </h3>
              {plan.product_id && (
                <div className="text-[10px] font-mono text-slate-400">
                  SKU: {plan.product_id}
                </div>
              )}
              <div className="flex items-baseline gap-1 pt-2">
                <span className={`text-3xl sm:text-4xl font-black ${isPremium ? 'text-white' : 'text-slate-900'}`}>
                  {plan.price_per_seat === 0 ? 'Gratis' : formatCurrency(plan.price_per_seat)}
                </span>
                {plan.price_per_seat > 0 && (
                  <span className={`text-xs font-medium ${isPremium ? 'text-slate-400' : 'text-slate-500'}`}>
                    {plan.interval === 'yearly' ? '/ año' : '/ mes'}
                  </span>
                )}
              </div>
            </div>

            {/* Desglose de Permisos de Uso */}
            <div
              className={`p-4 rounded-2xl space-y-2.5 text-xs ${
                isPremium ? 'bg-slate-800/80 border border-slate-700/60' : 'bg-slate-50 border border-slate-100'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-medium">
                  <PawPrint size={14} className="text-vp-coral" />
                  <span className={isPremium ? 'text-slate-300' : 'text-slate-600'}>Mascotas permitidas:</span>
                </span>
                <span
                  className={`font-black px-2 py-0.5 rounded-md text-[11px] ${
                    isPremium ? 'bg-slate-700 text-white' : 'bg-white text-slate-900 shadow-2xs'
                  }`}
                >
                  {perms.max_pets >= 999 ? 'Ilimitadas' : `${perms.max_pets} mascota${perms.max_pets !== 1 ? 's' : ''}`}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-medium">
                  <Video size={14} className="text-indigo-500" />
                  <span className={isPremium ? 'text-slate-300' : 'text-slate-600'}>Videoconsultas HD:</span>
                </span>
                <span
                  className={`font-black px-2 py-0.5 rounded-md text-[11px] ${
                    isPremium ? 'bg-slate-700 text-white' : 'bg-white text-slate-900 shadow-2xs'
                  }`}
                >
                  {perms.telemedicine_calls >= 999
                    ? 'Ilimitadas'
                    : perms.telemedicine_calls === 0
                    ? 'Copago (0 incl.)'
                    : `${perms.telemedicine_calls} al mes`}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-medium">
                  <Percent size={14} className="text-emerald-500" />
                  <span className={isPremium ? 'text-slate-300' : 'text-slate-600'}>Descuento Tienda:</span>
                </span>
                <span
                  className={`font-black px-2 py-0.5 rounded-md text-[11px] ${
                    perms.store_discount_pct > 0
                      ? 'bg-emerald-500/20 text-emerald-400'
                      : isPremium
                      ? 'bg-slate-700 text-slate-400'
                      : 'bg-white text-slate-400'
                  }`}
                >
                  {perms.store_discount_pct}% dto.
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-medium">
                  <Sparkles size={14} className="text-amber-400" />
                  <span className={isPremium ? 'text-slate-300' : 'text-slate-600'}>IA Veterinaria 24/7:</span>
                </span>
                <span className={`font-bold ${perms.ai_assistant ? 'text-emerald-400' : 'text-slate-400'}`}>
                  {perms.ai_assistant ? 'Habilitado' : 'No incluido'}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-medium">
                  <LifeBuoy size={14} className="text-rose-400" />
                  <span className={isPremium ? 'text-slate-300' : 'text-slate-600'}>Línea Urgencias:</span>
                </span>
                <span className={`font-bold ${perms.emergency_24_7 ? 'text-emerald-400' : 'text-slate-400'}`}>
                  {perms.emergency_24_7 ? '24/7 Prioritaria' : 'No incluido'}
                </span>
              </div>
            </div>

            {/* Lista de Features Visuales */}
            <div className="space-y-2 text-xs">
              <span className="text-[10px] font-extrabold uppercase tracking-wider block text-slate-400">
                Beneficios del Plan
              </span>
              <ul className="space-y-1.5">
                {plan.features?.map((feat, i) => (
                  <li key={i} className="flex items-start gap-2 text-[11px] leading-tight">
                    <Check size={14} className="text-emerald-500 shrink-0 mt-0.5" />
                    <span className={isPremium ? 'text-slate-300' : 'text-slate-600'}>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Botonera de Acción */}
            <div className="pt-4 border-t border-slate-200/40 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onEditPlan(plan)}
                className={`flex-1 py-3 px-4 rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer border-none shadow-xs ${
                  isPremium
                    ? 'bg-white text-slate-900 hover:bg-slate-100'
                    : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                <Edit3 size={14} />
                <span>Editar Plan & Límites</span>
              </button>

              <button
                type="button"
                onClick={() => onDeletePlan(plan.id, plan.name)}
                className="p-3 rounded-2xl bg-rose-50 text-rose-700 hover:bg-rose-100 transition-all cursor-pointer border-none"
                title="Eliminar Plan"
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
