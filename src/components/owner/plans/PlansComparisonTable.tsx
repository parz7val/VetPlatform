'use client'

import React from 'react'
import { Check, Minus } from 'lucide-react'
import type { UserPlanData } from '@/services/plans/plan-permissions.service'

interface PlansComparisonTableProps {
  plans: UserPlanData[]
}

export function PlansComparisonTable({ plans }: PlansComparisonTableProps) {
  if (!plans || plans.length === 0) return null

  const rows = [
    {
      label: 'Mascotas registradas',
      description: 'Límite de perfiles clínicos activos',
      values: plans.map(p =>
        p.permissions.max_pets >= 999 ? 'Ilimitadas' : `${p.permissions.max_pets}`
      ),
    },
    {
      label: 'Videoconsultas veterinarias',
      description: 'Consultas por videollamada HD incluidas cada mes',
      values: plans.map(p =>
        p.permissions.telemedicine_calls >= 999
          ? 'Ilimitadas'
          : p.permissions.telemedicine_calls > 0
          ? `${p.permissions.telemedicine_calls} / mes`
          : 'No incluidas'
      ),
    },
    {
      label: 'Asistente IA Veterinario',
      description: 'Orientación médica y triaje sintomático 24/7',
      values: plans.map(p => (p.permissions.ai_assistant ? 'Incluido' : 'No')),
    },
    {
      label: 'Línea de Urgencias 24/7',
      description: 'Atención médica prioritaria ante emergencias',
      values: plans.map(p => p.permissions.emergency_24_7),
    },
    {
      label: 'Descuento en Tienda VetPlatform',
      description: 'Descuento permanente en fármacos y productos',
      values: plans.map(p =>
        p.permissions.store_discount_pct > 0 ? `${p.permissions.store_discount_pct}% OFF` : '0%'
      ),
    },
    {
      label: 'Descarga Ficha Clínica en PDF',
      description: 'Pasaporte sanitario oficial descargable para viajes',
      values: plans.map(p => p.permissions.export_pdf),
    },
    {
      label: 'Recordatorios Sanitarios',
      description: 'Alertas de vacunas y desparasitaciones',
      values: plans.map(p => (p.permissions.automated_reminders ? 'Push / Multi' : 'Push')),
    },
  ]

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
      <div className="space-y-1">
        <h3 className="text-lg sm:text-xl font-black text-slate-900 m-0">
          Comparativa de Beneficios
        </h3>
        <p className="text-xs sm:text-sm text-slate-500 m-0">
          Revisa cada una de las coberturas y elige la que mejor se adapte a tu familia.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[540px]">
          <thead>
            <tr className="border-b border-slate-200">
              <th className="py-3 px-4 text-xs font-extrabold text-slate-400 uppercase tracking-wider w-2/5">
                Beneficio / Cobertura
              </th>
              {plans.map(p => (
                <th
                  key={p.id}
                  className="py-3 px-4 text-center text-xs sm:text-sm font-extrabold text-slate-900"
                >
                  {p.name.split('/')[0].trim()}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {rows.map((row, idx) => (
              <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                <td className="py-3.5 px-4">
                  <div className="font-bold text-slate-900">{row.label}</div>
                  <div className="text-[11px] text-slate-400 font-normal">{row.description}</div>
                </td>
                {row.values.map((val, vIdx) => (
                  <td key={vIdx} className="py-3.5 px-4 text-center">
                    {typeof val === 'boolean' ? (
                      val ? (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-100 text-emerald-600 mx-auto">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-slate-100 text-slate-400 mx-auto">
                          <Minus className="w-3.5 h-3.5" />
                        </span>
                      )
                    ) : (
                      <span
                        className={`font-bold ${
                          val === 'No incluidas' || val === 'No' || val === '0%'
                            ? 'text-slate-400'
                            : 'text-slate-800'
                        }`}
                      >
                        {val}
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
