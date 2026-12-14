'use client'

import React from 'react'
import Link from 'next/link'
import { Plus, Upload, Loader2, FileText } from 'lucide-react'
import type { InformesFilter, CombinedInformeItem } from './types'
import { DocCard } from './DocCard'
import { PrescriptionCard } from './PrescriptionCard'

export interface DocsInformesViewProps {
  petId: string
  isVet: boolean
  informesFilter: InformesFilter
  setInformesFilter: (filter: InformesFilter) => void
  rawInformesFilesCount: number
  prescriptionsCount: number
  loadingPrescriptions: boolean
  combinedItems: CombinedInformeItem[]
  openDropdownId: string | null
  setOpenDropdownId: (id: string | null) => void
  handleAnularClick: (id: string) => Promise<void>
  onOpenUpload: () => void
  addToast: (msg: string, type?: 'success' | 'error') => void
  today: Date
}

export function DocsInformesView({
  petId,
  isVet,
  informesFilter,
  setInformesFilter,
  rawInformesFilesCount,
  prescriptionsCount,
  loadingPrescriptions,
  combinedItems,
  openDropdownId,
  setOpenDropdownId,
  handleAnularClick,
  onOpenUpload,
  addToast,
  today,
}: DocsInformesViewProps) {
  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div>
          <p className="vp-h2 m-0 text-slate-800">Informes Médicos</p>
          <p className="text-xs text-slate-500 mt-1">
            Consulta los informes clínicos, análisis y recetas electrónicas de tu mascota.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isVet ? (
            <>
              <Link
                href={`/vet/pets/${petId}/prescriptions/new`}
                className="vp-btn vp-btn-primary gap-1.5 font-bold text-xs shadow-sm no-underline"
              >
                <Plus size={14} strokeWidth={2.5} /> Emitir Receta
              </Link>
              <Link
                href={`/vet/informes/new?pet=${petId}`}
                className="vp-btn bg-slate-800 hover:bg-slate-900 text-white gap-1.5 font-bold text-xs shadow-sm no-underline"
              >
                <Plus size={14} strokeWidth={2.5} /> Crear Informe
              </Link>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenUpload}
              className="vp-btn vp-btn-primary gap-1.5 px-4 py-2 text-xs font-bold shadow-sm"
            >
              <Upload size={14} /> Subir Documento
            </button>
          )}
        </div>
      </div>

      {/* Sub-filtro de Informes vs Recetas */}
      <div className="flex bg-slate-100 p-1 rounded-xl gap-1 mb-5 max-w-sm border border-slate-200/40">
        <button
          type="button"
          onClick={() => setInformesFilter('all')}
          className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer border-none ${
            informesFilter === 'all'
              ? 'bg-white text-slate-800 shadow-sm'
              : 'bg-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Todos ({rawInformesFilesCount + prescriptionsCount})
        </button>
        <button
          type="button"
          onClick={() => setInformesFilter('reports')}
          className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer border-none ${
            informesFilter === 'reports'
              ? 'bg-white text-slate-800 shadow-sm'
              : 'bg-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Informes ({rawInformesFilesCount})
        </button>
        <button
          type="button"
          onClick={() => setInformesFilter('prescriptions')}
          className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer border-none ${
            informesFilter === 'prescriptions'
              ? 'bg-white text-slate-800 shadow-sm'
              : 'bg-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Recetas ({prescriptionsCount})
        </button>
      </div>

      {loadingPrescriptions ? (
        <div className="text-center py-12 text-sm text-vp-muted flex flex-col items-center justify-center gap-2">
          <Loader2 size={24} className="animate-spin text-vp-coral" />
          <span>Cargando historial médico...</span>
        </div>
      ) : combinedItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-8 md:p-12 text-center rounded-2xl border border-slate-200/60 bg-slate-50/50 max-w-xl mx-auto my-6 animate-in fade-in duration-200">
          <div className="w-16 h-16 rounded-full bg-slate-100/80 flex items-center justify-center mb-4 text-slate-400">
            <FileText size={32} strokeWidth={1.5} />
          </div>
          <p className="text-base font-bold text-slate-800 m-[0_0_6px]">
            {informesFilter === 'all'
              ? 'No hay informes ni recetas registradas'
              : informesFilter === 'reports'
              ? 'No hay informes clínicos ni pruebas subidas'
              : 'No hay recetas electrónicas registradas'}
          </p>
          <p className="text-xs text-slate-500 max-w-sm m-[0_0_20px] leading-relaxed">
            {informesFilter === 'all'
              ? 'Los informes clínicos y tratamientos prescritos por tus veterinarios aparecerán aquí.'
              : informesFilter === 'reports'
              ? 'Aquí aparecerán los informes, pruebas médicas y análisis de laboratorio de tu mascota.'
              : 'Tratamientos y prescripciones veterinarias emitidas para tu mascota.'}
          </p>
          {isVet ? (
            <div className="flex items-center gap-2">
              <Link
                href={`/vet/pets/${petId}/prescriptions/new`}
                className="vp-btn vp-btn-primary shadow-sm gap-1.5 font-bold no-underline text-xs"
              >
                <Plus size={14} strokeWidth={2.5} /> Emitir Receta
              </Link>
              <Link
                href={`/vet/informes/new?pet=${petId}`}
                className="vp-btn bg-slate-800 hover:bg-slate-900 text-white shadow-sm gap-1.5 font-bold no-underline text-xs"
              >
                <Plus size={14} strokeWidth={2.5} /> Crear Informe
              </Link>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenUpload}
              className="vp-btn vp-btn-primary gap-1 px-4 py-2 text-xs font-bold shadow-sm"
            >
              <Plus size={14} /> Subir Documento
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3.5 animate-in fade-in duration-200">
          {combinedItems.map((item) => {
            if (item.type === 'file') {
              return <DocCard key={item.id} doc={item.raw} addToast={addToast} />
            }
            return (
              <PrescriptionCard
                key={item.id}
                p={item.raw}
                isVet={isVet}
                openDropdownId={openDropdownId}
                setOpenDropdownId={setOpenDropdownId}
                handleAnularClick={handleAnularClick}
                addToast={addToast}
                today={today}
              />
            )
          })}
        </div>
      )}
    </>
  )
}
