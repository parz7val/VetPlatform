'use client'

import React from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, FileText } from 'lucide-react'
import { PetSummary, TreatmentData, GeneratedRx, VetProfile } from './types'
import { formatDate } from '@/lib/utils/date'

export default function PublishStep4({
  t,
  pet,
  rxList,
  vet,
  onReset,
}: {
  t: TreatmentData
  pet: PetSummary | null
  rxList: GeneratedRx[]
  vet: VetProfile | null
  onReset: () => void
}) {
  const router = useRouter()
  const licenseNum = vet?.license_number || 'Colegiado'

  return (
    <div className="flex flex-col items-center justify-center py-16 space-y-6 text-center">
      <div className="w-20 h-20 rounded-full bg-emerald-100 border-4 border-emerald-200 flex items-center justify-center shadow-lg shadow-emerald-200/50 animate-in zoom-in-50 duration-300">
        <CheckCircle2 size={40} className="text-emerald-600" strokeWidth={2} />
      </div>

      <div className="space-y-2 max-w-md">
        <h2 className="text-xl font-black text-slate-900">¡Receta firmada y publicada!</h2>
        <p className="text-sm text-slate-500 font-medium">
          Las {rxList.length} recetas han sido firmadas digitalmente con el nº de colegiado{' '}
          <strong className="text-slate-700">{licenseNum}</strong> y publicadas correctamente.
        </p>
      </div>

      {/* Summary card */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs w-full max-w-sm text-left space-y-3">
        <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center">
            <FileText size={18} className="text-rose-500" />
          </div>
          <div>
            <p className="text-xs font-black text-slate-900">{t.medicationName}</p>
            <p className="text-[11px] text-slate-500 font-medium">{t.presentation}</p>
          </div>
        </div>
        <div className="space-y-1.5 text-[11.5px]">
          <div className="flex justify-between">
            <span className="text-slate-500">Paciente</span>
            <span className="font-bold text-slate-800">{pet?.name || '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Duración</span>
            <span className="font-bold text-slate-800">
              {t.totalDurationDays} {t.durationUnit}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Inicio</span>
            <span className="font-bold text-slate-800">{formatDate(t.startDate, 'short')}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Recetas generadas</span>
            <span className="font-black text-rose-600 bg-rose-50 border border-rose-100 px-2 py-0.5 rounded-md">
              {rxList.length}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <button
          type="button"
          onClick={() => router.push(`/vet/pets/${pet?.id || ''}?created_prescription=true`)}
          className="px-6 py-2.5 rounded-xl border border-slate-200/90 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 hover:border-slate-300 active:scale-[0.98] transition-all cursor-pointer shadow-2xs"
        >
          Volver al paciente
        </button>
        <button
          type="button"
          onClick={onReset}
          className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 active:scale-[0.98] transition-all shadow-sm hover:shadow-md hover:shadow-rose-500/20 flex items-center gap-2 cursor-pointer border-none"
        >
          <FileText size={13} />
          <span>Nueva receta</span>
        </button>
      </div>
    </div>
  )
}
