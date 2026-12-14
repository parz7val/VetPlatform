'use client'

import React from 'react'
import { PetSummary, TreatmentData } from './types'
import { formatDate } from '@/lib/utils/date'

export default function TreatmentSummaryPanel({
  pet,
  t,
  rxCount,
}: {
  pet: PetSummary | null
  t: TreatmentData
  rxCount: number
}) {
  const rows = [
    { label: 'Paciente', value: pet?.name || '—', bold: true },
    { label: 'Medicamento', value: t.medicationName, bold: true },
    { label: 'Presentación', value: t.presentation },
    { label: 'Dosis por toma', value: `${t.dosePerTake} ${t.doseUnit}` },
    { label: 'Frecuencia', value: `${t.frequency} (${t.schedulePauta})` },
    { label: 'Vía', value: t.route },
    { label: 'Duración total', value: `${t.totalDurationDays} ${t.durationUnit}` },
    { label: 'Inicio', value: formatDate(t.startDate, 'short') },
  ]

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/50">
        <h3 className="text-[11px] font-black text-slate-600 uppercase tracking-widest">
          Resumen del tratamiento
        </h3>
      </div>
      <div className="divide-y divide-slate-50">
        {rows.map(({ label, value, bold }) => (
          <div key={label} className="flex items-start justify-between gap-3 px-4 py-2.5">
            <span className="text-[11px] text-slate-500 font-medium shrink-0 pt-px">{label}</span>
            <span
              className={`text-[11px] text-right leading-snug ${
                bold ? 'font-extrabold text-slate-900' : 'font-semibold text-slate-700'
              }`}
            >
              {value}
            </span>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between px-4 py-3 bg-rose-50/60 border-t border-rose-100/80">
        <span className="text-[11px] text-rose-600 font-bold">Nº estimado de recetas</span>
        <span className="font-black text-rose-600 text-xs bg-white border border-rose-200 px-2.5 py-1 rounded-lg shadow-2xs">
          {rxCount}
        </span>
      </div>
    </div>
  )
}
