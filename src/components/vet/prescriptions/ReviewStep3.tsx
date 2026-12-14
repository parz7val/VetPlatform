'use client'

import React from 'react'
import { ArrowLeft, ArrowRight, Info, Loader2 } from 'lucide-react'
import { PetSummary, TreatmentData, GeneratedRx, VetProfile } from './types'
import PrescriptionTable from './PrescriptionTable'
import TreatmentSummaryPanel from './TreatmentSummaryPanel'
import SignaturePanel from './SignaturePanel'
import DraftPreviewPanel from './DraftPreviewPanel'
import { addDaysToDateString } from '@/lib/utils/time'
import { formatDate } from '@/lib/utils/date'

function addDays(isoDate: string, days: number): string {
  return addDaysToDateString(isoDate, days)
}

export default function ReviewStep3({
  t,
  pet,
  rxList,
  vet,
  onBack,
  onSign,
  submitting,
  error,
}: {
  t: TreatmentData
  pet: PetSummary | null
  rxList: GeneratedRx[]
  vet: VetProfile | null
  onBack: () => void
  onSign: () => void
  submitting: boolean
  error: string
}) {
  const totalDays = parseInt(t.totalDurationDays, 10) || 30
  const packSize = parseInt(t.presentation.match(/(\d+)/)?.[1] || '28', 10) || 28
  const endDate = addDays(t.startDate, totalDays - 1)

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-bold text-slate-800">Paso 3 de 4: Revisar y firmar borrador</p>
        <p className="text-xs text-slate-500 mt-1 font-medium leading-relaxed">
          Revisa la información de todas las recetas generadas y firma el borrador antes de su publicación.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left column: Controls */}
        <div className="xl:col-span-5 min-w-0 space-y-4 order-2 xl:order-1">
          {/* Table Card */}
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50/50">
              <div>
                <p className="text-[11px] font-black text-slate-800">Recetas generadas</p>
                <p className="text-[10px] text-slate-500 font-medium mt-px">
                  {packSize} comprimidos por dispensación
                </p>
              </div>
              <span className="bg-rose-100 text-rose-700 text-[10px] font-black px-2.5 py-1 rounded-full border border-rose-200/80">
                {rxList.length} recetas
              </span>
            </div>
            <PrescriptionTable rxList={rxList} />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 bg-rose-50/60 border-t border-rose-100 text-[10.5px] font-semibold text-rose-800">
              <span>
                Duración: <strong>{totalDays} días</strong>
              </span>
              <span className="text-rose-300">·</span>
              <span>
                Inicio: <strong>{formatDate(t.startDate, 'short')}</strong>
              </span>
              <span className="text-rose-300">·</span>
              <span>
                Fin: <strong>{formatDate(endDate, 'short')}</strong>
              </span>
            </div>
          </div>

          {/* Treatment Summary */}
          <TreatmentSummaryPanel pet={pet} t={t} rxCount={rxList.length} />

          {/* Signature Panel */}
          <SignaturePanel vet={vet} />

          {error && (
            <div className="text-rose-600 text-xs font-semibold bg-rose-50 p-3.5 rounded-xl border border-rose-100 flex items-center gap-2">
              <Info size={13} className="text-rose-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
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
              onClick={onSign}
              disabled={submitting}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-xs font-bold text-white active:scale-[0.98] transition-all shadow-sm hover:shadow-md flex items-center justify-center gap-2.5 cursor-pointer border-none group disabled:opacity-50"
              style={{ background: 'var(--vp-coral)' }}
            >
              {submitting ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Firmando...</span>
                </>
              ) : (
                <>
                  <span>Firmar borrador</span>
                  <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right column: Draft Preview Document */}
        <div className="xl:col-span-7 min-w-0 order-1 xl:order-2">
          <DraftPreviewPanel pet={pet} t={t} rxList={rxList} vet={vet} />
        </div>
      </div>
    </div>
  )
}
