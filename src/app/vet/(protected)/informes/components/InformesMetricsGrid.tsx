'use client'

import React from 'react'
import { FileText, Activity, Pill, Sparkles, TrendingUp, TrendingDown, type LucideIcon } from 'lucide-react'
import type { InformesDashboardMetrics } from '@/services/vet/informes.service'

function GrowthBadge({ value }: { value: number }) {
  if (value > 0) {
    return (
      <span className="text-[10px] font-bold text-emerald-600 flex items-center bg-emerald-50 px-1.5 py-0.5 rounded-lg shrink-0">
        <TrendingUp size={10} className="mr-0.5" /> +{value}%
      </span>
    )
  }
  if (value < 0) {
    return (
      <span className="text-[10px] font-bold text-rose-600 flex items-center bg-rose-50 px-1.5 py-0.5 rounded-lg shrink-0">
        <TrendingDown size={10} className="mr-0.5" /> {value}%
      </span>
    )
  }
  return (
    <span className="text-[10px] font-bold text-slate-500 flex items-center bg-slate-50 border border-slate-100 px-1.5 py-0.5 rounded-lg shrink-0">
      0%
    </span>
  )
}

interface MetricCardItem {
  label: string
  value: string | number
  growth: number
  subtitle: string
  iconClass: string
  Icon: LucideIcon
}

export function InformesMetricsGrid({ metrics }: { metrics: InformesDashboardMetrics }) {
  const cards: MetricCardItem[] = [
    {
      label: 'Informes este mes',
      value: metrics.reportsCount,
      growth: metrics.reportsGrowth,
      subtitle: 'Emitidos en consulta activa',
      iconClass: 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white',
      Icon: FileText,
    },
    {
      label: 'Recetas Activas',
      value: metrics.activePrescriptions,
      growth: metrics.activePrescriptionsGrowth,
      subtitle: 'Tratamientos vigentes',
      iconClass: 'bg-rose-50 text-rose-600 group-hover:bg-rose-600 group-hover:text-white',
      Icon: Pill,
    },
    {
      label: 'Ratio Asistencia IA',
      value: `${metrics.aiRatio}%`,
      growth: metrics.aiRatioGrowth,
      subtitle: 'Redacción asistida',
      iconClass: 'bg-purple-50 text-purple-600 group-hover:bg-purple-600 group-hover:text-white',
      Icon: Sparkles,
    },
    {
      label: 'Pacientes Atendidos',
      value: metrics.activePatients,
      growth: metrics.activePatientsGrowth,
      subtitle: 'Historias clínicas únicas',
      iconClass: 'bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white',
      Icon: Activity,
    },
  ]

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map(({ label, value, growth, subtitle, iconClass, Icon }) => (
        <div
          key={label}
          className="metrics-card bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm hover:shadow-md transition-all duration-300 relative overflow-hidden group"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{label}</span>
            <span className={`p-2.5 rounded-2xl transition-colors shrink-0 ${iconClass}`}>
              <Icon size={18} />
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-800 display-font">{value}</span>
            <GrowthBadge value={growth} />
          </div>
          <p className="text-[10px] text-slate-400 mt-2 font-medium">{subtitle}</p>
        </div>
      ))}
    </div>
  )
}
