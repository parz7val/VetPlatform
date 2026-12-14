'use client'

import React from 'react'
import { Shield, Video, ShoppingBag, HeartPulse, CheckCircle2 } from 'lucide-react'
import type { PlanPermissions } from '@/services/plans/plan-permissions.service'

interface CurrentPlanHeaderProps {
  planName: string
  price: number
  permissions: PlanPermissions
  activePetsCount: number
  isDefault: boolean
}

export function CurrentPlanHeader({
  planName,
  price,
  permissions,
  activePetsCount,
  isDefault,
}: CurrentPlanHeaderProps) {
  const maxPets = permissions.max_pets
  const petQuotaPercent = maxPets >= 999 ? 20 : Math.min(100, Math.round((activePetsCount / maxPets) * 100))
  const petQuotaLabel = maxPets >= 999 ? `${activePetsCount} mascotas (Sin límite)` : `${activePetsCount} de ${maxPets} mascotas`

  return (
    <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 text-white shadow-xl">
      {/* Decorative background glow */}
      <div className="absolute -top-24 -right-24 w-72 h-72 bg-[var(--vp-coral)] opacity-15 blur-3xl rounded-full pointer-events-none" />

      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[var(--vp-coral)]/20 border border-[var(--vp-coral)]/40 flex items-center justify-center text-[var(--vp-coral)]">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--vp-coral)]">
                {isDefault ? 'Plan Básico Gratuito' : 'Plan Activo'}
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-white m-0 tracking-tight">
                {planName}
              </h2>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-slate-300 max-w-xl font-normal leading-relaxed m-0">
            {price === 0
              ? 'Disfrutas del plan básico con recordatorios sanitarios y 1 mascota registrada.'
              : `Tu suscripción activa incluye videoconsultas veterinarias y descuentos exclusivos en la tienda.`}
          </p>

          {/* Quick Benefit Badges */}
          <div className="flex flex-wrap gap-2 pt-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-800/90 border border-slate-700 text-slate-200">
              <Video className="w-3.5 h-3.5 text-blue-400" />
              {permissions.telemedicine_calls >= 999
                ? 'Videoconsultas ilimitadas'
                : permissions.telemedicine_calls > 0
                ? `${permissions.telemedicine_calls} videoconsultas/mes`
                : 'Sin videoconsultas'}
            </span>

            {permissions.store_discount_pct > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-800/90 border border-slate-700 text-slate-200">
                <ShoppingBag className="w-3.5 h-3.5 text-emerald-400" />
                {permissions.store_discount_pct}% dto. en Tienda
              </span>
            )}

            {permissions.emergency_24_7 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-500/20 border border-red-500/30 text-red-300">
                <HeartPulse className="w-3.5 h-3.5 text-red-400" />
                Urgencias 24/7
              </span>
            )}

            {permissions.export_pdf && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-800/90 border border-slate-700 text-slate-200">
                <CheckCircle2 className="w-3.5 h-3.5 text-[var(--vp-coral)]" />
                Historial Clínico PDF
              </span>
            )}
          </div>
        </div>

        {/* Pet Quota Widget */}
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 sm:p-5 w-full md:w-64 shrink-0 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400 font-medium">Cupo de Mascotas</span>
            <span className="text-white font-bold">{petQuotaLabel}</span>
          </div>

          <div className="w-full bg-slate-700 rounded-full h-2 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                petQuotaPercent >= 100 ? 'bg-amber-500' : 'bg-[var(--vp-coral)]'
              }`}
              style={{ width: `${petQuotaPercent}%` }}
            />
          </div>

          <p className="text-[11px] text-slate-400 m-0">
            {activePetsCount >= maxPets && maxPets < 999
              ? 'Has alcanzado el límite de mascotas de tu plan.'
              : 'Puedes registrar mascotas dentro de tu cobertura.'}
          </p>
        </div>
      </div>
    </div>
  )
}
