'use client'

import React from 'react'
import {
  BookOpen,
  ShieldAlert,
  ShieldCheck,
  Upload,
  Plus,
  AlertTriangle,
  Info,
} from 'lucide-react'
import type { PetFile } from '@/types'
import type { SubTabKey, InsuranceSubTab } from './types'
import { DocCard } from './DocCard'

export interface DocsFolderViewProps {
  activeSubTab: SubTabKey
  insuranceSubTab: InsuranceSubTab
  setInsuranceSubTab: (subTab: InsuranceSubTab) => void
  files: PetFile[]
  onOpenUpload: () => void
  addToast: (msg: string, type?: 'success' | 'error') => void
}

export function DocsFolderView({
  activeSubTab,
  insuranceSubTab,
  setInsuranceSubTab,
  files,
  onOpenUpload,
  addToast,
}: DocsFolderViewProps) {
  const getSubTabTitle = () => {
    if (activeSubTab === 'passport') return 'Pasaporte de la Mascota'
    if (activeSubTab === 'insurance') {
      return insuranceSubTab === 'rc'
        ? 'Seguro de Responsabilidad Civil'
        : 'Seguro Médico Veterinario'
    }
    return 'Documentos Clínicos'
  }

  return (
    <>
      <div className="flex items-center justify-between mb-4 animate-in fade-in duration-200">
        <p className="vp-h2 m-0 text-slate-800">{getSubTabTitle()}</p>
        {files.length > 0 && (
          <button
            type="button"
            onClick={onOpenUpload}
            className="vp-btn vp-btn-primary gap-1 px-4 py-2 text-xs font-bold shadow-sm"
          >
            <Upload size={14} /> Subir Documento
          </button>
        )}
      </div>

      {/* Insurance sub-navigation */}
      {activeSubTab === 'insurance' && (
        <div className="mb-5 space-y-4">
          {/* Toggle pills */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setInsuranceSubTab('rc')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                insuranceSubTab === 'rc'
                  ? 'bg-amber-50 border-amber-300 text-amber-800 shadow-sm'
                  : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
              }`}
            >
              <ShieldAlert
                size={13}
                className={insuranceSubTab === 'rc' ? 'text-amber-600' : 'text-slate-400'}
              />
              Seguro RC
            </button>
            <button
              type="button"
              onClick={() => setInsuranceSubTab('medico')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                insuranceSubTab === 'medico'
                  ? 'bg-sky-50 border-sky-300 text-sky-800 shadow-sm'
                  : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
              }`}
            >
              <ShieldCheck
                size={13}
                className={insuranceSubTab === 'medico' ? 'text-sky-600' : 'text-slate-400'}
              />
              Seguro Médico
            </button>
          </div>

          {/* Info banner */}
          {insuranceSubTab === 'rc' ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 flex gap-3">
              <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-amber-800 m-0 mb-0.5">
                  Seguro de Responsabilidad Civil (RC)
                </p>
                <p className="text-[11px] text-amber-700 m-0 leading-relaxed">
                  En España, la <strong>Ley de Bienestar Animal (5/2023)</strong> obliga a todos los
                  propietarios de perros a contratar un seguro de RC. Adjunta aquí la póliza vigente
                  de tu mascota.
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-3.5 flex gap-3">
              <Info size={15} className="text-sky-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-sky-800 m-0 mb-0.5">
                  Seguro Médico Veterinario
                </p>
                <p className="text-[11px] text-sky-700 m-0 leading-relaxed">
                  Cubre gastos veterinarios como consultas, cirugías o análisis clínicos. Adjunta la
                  póliza y la cartilla del seguro de salud de tu mascota.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {files.length === 0 ? (
        <div className="border-[1.5px] border-dashed border-vp-border-md rounded-[18px] p-[48px_24px] text-center bg-slate-50/40 animate-in fade-in duration-200">
          <div className="flex justify-center mb-3 text-slate-400">
            {activeSubTab === 'passport' ? (
              <BookOpen size={32} strokeWidth={1.5} />
            ) : insuranceSubTab === 'rc' ? (
              <ShieldAlert size={32} strokeWidth={1.5} className="text-amber-400" />
            ) : (
              <ShieldCheck size={32} strokeWidth={1.5} className="text-sky-400" />
            )}
          </div>
          <p className="text-sm font-semibold text-slate-700 mb-1">
            No hay documentos en esta carpeta
          </p>
          <p className="text-xs text-slate-500 max-w-xs mx-auto mb-4 leading-relaxed">
            {activeSubTab === 'passport'
              ? 'Sube el pasaporte o cartilla oficial de viajes de esta mascota.'
              : insuranceSubTab === 'rc'
              ? 'Adjunta la póliza del seguro de Responsabilidad Civil vigente, obligatorio por ley en España para perros.'
              : 'Sube la póliza y documentación del seguro médico veterinario de tu mascota.'}
          </p>
          <button
            type="button"
            onClick={onOpenUpload}
            className="vp-btn vp-btn-primary gap-1 px-4 py-2 text-xs font-bold shadow-sm"
          >
            <Plus size={14} /> Subir Documento
          </button>
        </div>
      ) : (
        <div className="space-y-2.5 animate-in fade-in duration-200">
          {files.map((d) => (
            <DocCard key={d.id} doc={d} addToast={addToast} />
          ))}
        </div>
      )}
    </>
  )
}
