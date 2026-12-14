'use client'

import React from 'react'
import { ArrowLeft, ArrowRight, Info } from 'lucide-react'
import { PetSummary, TreatmentData, GeneratedRx } from './types'
import PrescriptionTable from './PrescriptionTable'
import TreatmentSummaryPanel from './TreatmentSummaryPanel'
import { addDaysToDateString } from '@/lib/utils/time'
import { formatDate } from '@/lib/utils/date'

function addDays(isoDate: string, days: number): string {
  return addDaysToDateString(isoDate, days)
}

export default function GenerateStep2({
  t,
  pet,
  rxList,
  onBack,
  onNext,
}: {
  t: TreatmentData
  pet: PetSummary | null
  rxList: GeneratedRx[]
  onBack: () => void
  onNext: () => void
}) {
  const totalDays = parseInt(t.totalDurationDays, 10) || 30
  const packSize = parseInt(t.presentation.match(/(\d+)/)?.[1] || '28', 10) || 28
  const endDate = addDays(t.startDate, totalDays - 1)

  return (
    <div>
      <div className="mb-4">
        <p className="text-sm font-bold text-slate-800">Paso 2 de 4: Generar recetas</p>
        <p className="text-xs text-slate-500 mt-0.5 font-medium">
          Revisa el calendario de dispensación generado automáticamente.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <p className="text-xs font-black text-slate-800">
                Recetas generadas <span className="text-rose-600 ml-1">({rxList.length} recetas)</span>
              </p>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                Cada receta corresponde a {packSize} comprimidos que corresponde dispensar.
              </p>
            </div>
            <PrescriptionTable rxList={rxList} />
            <div className="px-5 py-3 bg-rose-50/40 border-t border-rose-100 flex flex-wrap gap-4 text-[11px] font-semibold text-rose-800">
              <span>
                Duración total: <strong>{totalDays} días ({totalDays} comprimidos)</strong>
              </span>
              <span>·</span>
              <span>
                Inicio: <strong>{formatDate(t.startDate, 'short')}</strong>
              </span>
              <span>·</span>
              <span>
                Fin: <strong>{formatDate(endDate, 'short')}</strong>
              </span>
              <Info size={13} className="text-rose-500 self-center" />
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBack}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-200/90 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 hover:border-slate-300 active:scale-[0.98] transition-all cursor-pointer shadow-2xs flex items-center justify-center gap-2"
            >
              <ArrowLeft size={14} />
              <span>Volver</span>
            </button>
            <button
              type="button"
              onClick={onNext}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-xs font-bold text-white active:scale-[0.98] transition-all shadow-sm hover:shadow-md flex items-center justify-center gap-2.5 cursor-pointer border-none group"
              style={{ background: 'var(--vp-coral)' }}
            >
              <span>Continuar</span>
              <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-4">
          <TreatmentSummaryPanel pet={pet} t={t} rxCount={rxList.length} />
        </div>
      </div>
    </div>
  )
}
