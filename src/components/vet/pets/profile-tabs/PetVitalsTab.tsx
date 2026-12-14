'use client'

import React from 'react'
import VitalsCharts, { type VitalRecord } from '../VitalsCharts'

interface PetVitalsTabProps {
  vitalsHistory: VitalRecord[]
  vitalsRange: number
  setVitalsRange: (range: number) => void
}

export default function PetVitalsTab({
  vitalsHistory,
  vitalsRange,
  setVitalsRange,
}: PetVitalsTabProps) {
  return (
    <div className="bg-white rounded-3xl border border-slate-200/70 p-6 shadow-sm space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-6 rounded-full bg-vp-coral" />
          <h2 className="text-base font-bold text-slate-800 display-font">Evolución de constantes vitales</h2>
        </div>

        <div className="flex bg-slate-100 p-1 rounded-xl gap-0.5 border border-slate-200/40">
          {[
            { label: '30 días', days: 30 },
            { label: '90 días', days: 90 },
            { label: '1 año', days: 365 },
          ].map(r => (
            <button
              key={r.days}
              onClick={() => setVitalsRange(r.days)}
              className={`px-3 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                vitalsRange === r.days ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <VitalsCharts vitals={vitalsHistory} daysLimit={vitalsRange} />
    </div>
  )
}
